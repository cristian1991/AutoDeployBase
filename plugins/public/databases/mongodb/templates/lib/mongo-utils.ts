/**
 * MongoDB-specific utilities
 */

/**
 * Validate MongoDB ObjectId format
 */
export function isValidObjectId(id: string): boolean {
  return /^[a-fA-F0-9]{24}$/.test(id);
}

/**
 * Build MongoDB aggregation pipeline
 */
export interface AggregationStage {
  $match?: Record<string, any>;
  $group?: Record<string, any>;
  $sort?: Record<string, 1 | -1>;
  $limit?: number;
  $skip?: number;
  $project?: Record<string, any>;
  $lookup?: {
    from: string;
    localField: string;
    foreignField: string;
    as: string;
  };
  $unwind?: string | { path: string; preserveNullAndEmptyArrays?: boolean };
}

export function buildAggregation(...stages: AggregationStage[]): AggregationStage[] {
  return stages.filter(Boolean);
}

/**
 * Build text search query
 */
export function buildTextSearchQuery(searchTerm: string, fields: string[]): Record<string, any> {
  const searchRegex = new RegExp(searchTerm, 'i');
  return {
    OR: fields.map(field => ({
      [field]: { contains: searchTerm, mode: 'insensitive' }
    }))
  };
}

/**
 * Build geospatial query (near point)
 */
export interface GeoPoint {
  type: 'Point';
  coordinates: [number, number]; // [longitude, latitude]
}

export function buildNearQuery(
  field: string,
  point: GeoPoint,
  maxDistanceMeters: number
): Record<string, any> {
  return {
    [field]: {
      $near: {
        $geometry: point,
        $maxDistance: maxDistanceMeters
      }
    }
  };
}

/**
 * Build date range query
 */
export function buildDateRangeQuery(field: string, start?: Date, end?: Date): Record<string, any> {
  const query: Record<string, any> = {};

  if (start && end) {
    query[field] = { gte: start, lte: end };
  } else if (start) {
    query[field] = { gte: start };
  } else if (end) {
    query[field] = { lte: end };
  }

  return query;
}

/**
 * Sanitize user input for MongoDB queries
 */
export function sanitizeInput(input: string): string {
  // Remove MongoDB operators from user input
  return input.replace(/\$|\{|\}/g, '');
}

/**
 * Build bulk write operations
 */
export interface BulkOperation<T> {
  type: 'create' | 'update' | 'delete';
  data?: Partial<T>;
  where?: Record<string, any>;
}

export function prepareBulkOperations<T>(operations: BulkOperation<T>[]): any[] {
  return operations.map(op => {
    switch (op.type) {
      case 'create':
        return { create: op.data };
      case 'update':
        return { update: { where: op.where, data: op.data } };
      case 'delete':
        return { delete: { where: op.where } };
      default:
        throw new Error(`Unknown operation type: ${op.type}`);
    }
  });
}
