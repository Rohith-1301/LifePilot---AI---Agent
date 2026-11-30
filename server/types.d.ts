declare module 'sql.js' {
  export interface Statement {
    bind(params?: any[]): boolean;
    step(): boolean;
    getAsObject(): Record<string, any>;
    free(): boolean;
  }
  export class Database {
    constructor(data?: ArrayLike<number> | Buffer | null);
    run(sql: string, params?: any[]): Database;
    prepare(sql: string): Statement;
    export(): Uint8Array;
  }
  export interface SqlJsStatic {
    Database: typeof Database;
  }
  export default function initSqlJs(): Promise<SqlJsStatic>;
}

declare module 'uuid' {
  export function v4(): string;
}
