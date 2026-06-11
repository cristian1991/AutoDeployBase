export interface ${Name} {
  id: string;
${typeFields}
  createdAt: string;
  updatedAt: string;
}

export type Create${Name}Input = Omit<${Name}, 'id' | 'createdAt' | 'updatedAt'>;
export type Update${Name}Input = Partial<Create${Name}Input>;
