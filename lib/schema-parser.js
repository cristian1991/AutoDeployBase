/**
 * PostgreSQL Schema Parser
 *
 * Parses PostgreSQL DDL and extracts:
 * - Tables with columns, types, constraints
 * - Enums (from CREATE TYPE or CHECK constraints)
 * - Foreign keys
 * - Indexes
 */

export function parsePostgreSQLSchema(sql) {
  const schema = {
    tables: [],
    enums: [],
    relationships: []
  };

  // Remove comments, triggers, functions, and insert statements
  sql = sql
    .replace(/--.*$/gm, '') // Remove single-line comments
    .replace(/\/\*[\s\S]*?\*\//g, '') // Remove multi-line comments
    .replace(/CREATE\s+OR\s+REPLACE\s+FUNCTION[\s\S]*?\$\$\s*LANGUAGE\s+\w+;/gi, '') // Remove functions with $$
    .replace(/CREATE\s+TRIGGER[\s\S]*?EXECUTE\s+(?:PROCEDURE|FUNCTION)\s+\w+\(\);/gi, '') // Remove triggers
    .replace(/INSERT\s+INTO[\s\S]*?;/gi, '') // Remove inserts (handles multiline)
    .replace(/SELECT[\s\S]*?(?:;|$)/gi, ''); // Remove selects (including UNION ALL)

  // Parse ENUM types from CREATE TYPE
  const enumRegex = /CREATE\s+TYPE\s+(\w+)\s+AS\s+ENUM\s*\((.*?)\);/gis;
  let enumMatch;
  while ((enumMatch = enumRegex.exec(sql)) !== null) {
    const [, name, valuesStr] = enumMatch;
    const values = valuesStr
      .split(',')
      .map(v => v.trim().replace(/'/g, '').replace(/"/g, ''))
      .filter(v => v);

    schema.enums.push({
      name: name,
      values: values
    });
  }

  // Note: We'll parse CHECK enums later inside the table loop to know the table name

  // Parse CREATE TABLE statements
  // Support both quoted ("TableName") and unquoted (tablename) table names
  const tableRegex = /CREATE TABLE (?:IF NOT EXISTS\s+)?(?:"(\w+)"|(\w+))\s*\(([\s\S]*?)\);/gi;
  let tableMatch;

  while ((tableMatch = tableRegex.exec(sql)) !== null) {
    // tableName can be in group 1 (quoted) or group 2 (unquoted)
    const tableName = tableMatch[1] || tableMatch[2];
    const columnsStr = tableMatch[3];

    const table = {
      name: tableName,
      columns: [],
      primaryKey: null,
      foreignKeys: [],
      indexes: []
    };

    // Parse columns and constraints - handle commas inside parentheses
    // This handles: CHECK (col IN ('val1', 'val2')), NUMERIC(10,2), DEFAULT ARRAY['a','b']
    let depth = 0;
    let result = '';

    for (let i = 0; i < columnsStr.length; i++) {
      const char = columnsStr[i];

      if (char === '(') {
        depth++;
      } else if (char === ')') {
        depth--;
      }

      // Replace commas inside parentheses with placeholder
      if (char === ',' && depth > 0) {
        result += '___COMMA___';
      } else {
        result += char;
      }
    }

    const lines = result.split(',').map(l => l.trim().replace(/___COMMA___/g, ',')).filter(l => l);

    for (const line of lines) {
      // Check if it's a TABLE-LEVEL constraint (not inline column constraint)
      // Table-level PRIMARY KEY has format: PRIMARY KEY (column_name)
      // Inline column PRIMARY KEY has format: column_name TYPE PRIMARY KEY
      if (line.toUpperCase().includes('PRIMARY KEY')) {
        const pkMatch = line.match(/PRIMARY KEY\s*\((.*?)\)/i);
        if (pkMatch) {
          // This is a table-level constraint
          table.primaryKey = pkMatch[1].trim();
          continue; // Skip to next line
        }
        // If no match, it's an inline PRIMARY KEY - fall through to column parsing
      }

      if (line.toUpperCase().includes('FOREIGN KEY')) {
        const fkMatch = line.match(/FOREIGN KEY\s*\((.*?)\)\s*REFERENCES\s*(\w+)\s*\((.*?)\)/i);
        if (fkMatch) {
          table.foreignKeys.push({
            column: fkMatch[1].trim(),
            referencedTable: fkMatch[2].trim(),
            referencedColumn: fkMatch[3].trim()
          });
        }
        continue;
      }

      // Parse column definition - support quoted column names
      // The type regex handles: VARCHAR(255), NUMERIC(10,2), TIMESTAMP, TEXT[], etc.
      const columnMatch = line.match(/^(?:"(\w+)"|(\w+))\s+([\w\[\]]+(?:\([^)]*\))?)/);
      if (columnMatch) {
        const columnName = columnMatch[1] || columnMatch[2]; // Quoted or unquoted
        const columnType = columnMatch[3];
        const restOfLine = line.substring(columnMatch[0].length);

        const column = {
          name: columnName,
          type: columnType.toUpperCase().replace('[]', ''),
          isPrimaryKey: restOfLine.toUpperCase().includes('PRIMARY KEY'),
          isNullable: !restOfLine.toUpperCase().includes('NOT NULL') && !restOfLine.toUpperCase().includes('PRIMARY KEY'),
          isUnique: restOfLine.toUpperCase().includes('UNIQUE'),
          defaultValue: null,
          isArray: columnType.includes('[]'),
          references: null,
          checkConstraint: null
        };

        // Check for DEFAULT - handle complex expressions
        const defaultMatch = restOfLine.match(/DEFAULT\s+([^,]+?)(?:\s*,|\s*CHECK|\s*REFERENCES|\s*PRIMARY\s+KEY|\s*$)/i);
        if (defaultMatch) {
          let defaultVal = defaultMatch[1].trim();
          // Handle gen_random_uuid()::text or gen_random_uuid()
          if (defaultVal.includes('gen_random_uuid')) {
            column.defaultValue = 'cuid()';
          } else if (defaultVal.includes('CURRENT_TIMESTAMP') || defaultVal.includes('now()')) {
            column.defaultValue = 'now()';
          } else if (defaultVal === "'cuid'" || defaultVal === '"cuid"') {
            column.defaultValue = 'cuid()';
          } else {
            column.defaultValue = defaultVal;
          }
        }

        // Check for CHECK constraint - extract enum values (handles multiline)
        const checkMatch = restOfLine.match(/CHECK\s*\(\s*\w+\s+IN\s*\(([\s\S]*?)\)\)/i);
        if (checkMatch) {
          const values = checkMatch[1]
            .split(',')
            .map(v => v.trim().replace(/'/g, '').replace(/"/g, '').replace(/\n/g, '').replace(/\r/g, ''))
            .filter(v => v);
          column.checkConstraint = values;

          // Create table-specific enum name to avoid collisions
          const enumName = tableName + '_' + columnName + '_enum';

          // Check if enum already exists
          let enumDef = schema.enums.find(e => e.name === enumName);
          if (!enumDef) {
            // Create new synthetic enum
            enumDef = {
              name: enumName,
              values: values,
              synthetic: true,
              columnName: columnName,
              tableName: tableName
            };
            schema.enums.push(enumDef);
          }

          column.enumType = enumDef.name;
        }

        // Check for REFERENCES (inline FK)
        const refMatch = restOfLine.match(/REFERENCES\s+(\w+)\s*\((\w+)\)/i);
        if (refMatch) {
          column.references = {
            table: refMatch[1],
            column: refMatch[2]
          };
          schema.relationships.push({
            from: tableName,
            fromColumn: columnName,
            to: refMatch[1],
            toColumn: refMatch[2]
          });
        }

        table.columns.push(column);
      }
    }

    // Mark primary key column
    if (table.primaryKey && !table.primaryKey.includes(',')) {
      const pkColumn = table.columns.find(c => c.name === table.primaryKey);
      if (pkColumn) {
        pkColumn.isPrimaryKey = true;
      }
    }

    schema.tables.push(table);
  }

  return schema;
}

/**
 * Map PostgreSQL types to Prisma types
 */
export function mapPostgresToPrisma(pgType) {
  const typeMap = {
    'VARCHAR': 'String',
    'TEXT': 'String',
    'CHAR': 'String',
    'CHARACTER VARYING': 'String',
    'INTEGER': 'Int',
    'INT': 'Int',
    'BIGINT': 'BigInt',
    'SMALLINT': 'Int',
    'SERIAL': 'Int',
    'BIGSERIAL': 'BigInt',
    'BOOLEAN': 'Boolean',
    'BOOL': 'Boolean',
    'TIMESTAMP': 'DateTime',
    'TIMESTAMPTZ': 'DateTime',
    'TIMESTAMP WITH TIME ZONE': 'DateTime',
    'TIMESTAMP WITHOUT TIME ZONE': 'DateTime',
    'DATETIME': 'DateTime',
    'DATE': 'DateTime',
    'TIME': 'DateTime',
    'NUMERIC': 'Decimal',
    'DECIMAL': 'Decimal',
    'REAL': 'Float',
    'DOUBLE PRECISION': 'Float',
    'FLOAT': 'Float',
    'JSON': 'Json',
    'JSONB': 'Json',
    'UUID': 'String',
    'BYTEA': 'Bytes'
  };

  // Remove length specifications like VARCHAR(255)
  const baseType = pgType.replace(/\(.*?\)/, '').trim().toUpperCase();

  return typeMap[baseType] || 'String';
}
