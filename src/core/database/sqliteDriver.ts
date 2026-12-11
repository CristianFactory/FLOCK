import * as SQLite from "expo-sqlite";
import type { DatabaseDriver, SqlBindValue, SqlRunResult } from "./driver";

export class ExpoSqliteDriver implements DatabaseDriver {
  private db: SQLite.SQLiteDatabase;

  constructor(db: SQLite.SQLiteDatabase) {
    this.db = db;
  }

  static async open(databaseName = "flock.db"): Promise<ExpoSqliteDriver> {
    const db = await SQLite.openDatabaseAsync(databaseName);
    return new ExpoSqliteDriver(db);
  }

  async execAsync(sql: string): Promise<void> {
    await this.db.execAsync(sql);
  }

  async runAsync(sql: string, params: SqlBindValue[] = []): Promise<SqlRunResult> {
    const result = await this.db.runAsync(sql, params);
    return {
      changes: result.changes,
      lastInsertRowId: result.lastInsertRowId,
    };
  }

  async getAllAsync<T>(sql: string, params: SqlBindValue[] = []): Promise<T[]> {
    return this.db.getAllAsync<T>(sql, params);
  }

  async getFirstAsync<T>(sql: string, params: SqlBindValue[] = []): Promise<T | null> {
    return this.db.getFirstAsync<T>(sql, params);
  }

  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    await this.db.withTransactionAsync(task);
  }
}
