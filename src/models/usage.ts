import { v4 as uuidv4 } from 'uuid';
import { UsageRecord, TimeWindow } from '../types';
import { getDatabase } from '../database';

export class UsageRecordModel {
  private db = getDatabase();

  async create(data: Omit<UsageRecord, 'id' | 'updatedAt'>): Promise<UsageRecord> {
    const id = uuidv4();
    const now = new Date();
    
    const stmt = this.db.prepare(`
      INSERT INTO usage_records (id, model_id, api_key_id, request_count, token_count, window_start, window_duration, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      data.modelId,
      data.apiKeyId,
      data.requestCount,
      data.tokenCount,
      data.windowStart.toISOString(),
      data.windowDuration,
      now.toISOString()
    );

    return {
      id,
      modelId: data.modelId,
      apiKeyId: data.apiKeyId,
      requestCount: data.requestCount,
      tokenCount: data.tokenCount,
      windowStart: data.windowStart,
      windowDuration: data.windowDuration,
      updatedAt: now
    };
  }

  async findByModelApiKeyWindow(
    modelId: string,
    apiKeyId: string,
    windowStart: Date,
    windowDuration: TimeWindow
  ): Promise<UsageRecord | null> {
    const stmt = this.db.prepare(`
      SELECT * FROM usage_records 
      WHERE model_id = ? AND api_key_id = ? AND window_start = ? AND window_duration = ?
    `);

    const row = stmt.get(
      modelId,
      apiKeyId,
      windowStart.toISOString(),
      windowDuration
    ) as any;

    if (!row) return null;
    return this.mapRowToUsageRecord(row);
  }

  async findByModelApiKey(
    modelId: string,
    apiKeyId: string,
    windowDuration?: TimeWindow,
    limit?: number
  ): Promise<UsageRecord[]> {
    let sql = `
      SELECT * FROM usage_records 
      WHERE model_id = ? AND api_key_id = ?
    `;
    
    const params: any[] = [modelId, apiKeyId];

    if (windowDuration) {
      sql += ' AND window_duration = ?';
      params.push(windowDuration);
    }

    sql += ' ORDER BY window_start DESC';

    if (limit) {
      sql += ' LIMIT ?';
      params.push(limit);
    }

    const stmt = this.db.prepare(sql);
    const rows = stmt.all(...params) as any[];

    return rows.map(row => this.mapRowToUsageRecord(row));
  }

  async findActiveWindows(
    modelId: string,
    apiKeyId: string,
    currentTime: Date = new Date()
  ): Promise<UsageRecord[]> {
    const oneMinuteAgo = new Date(currentTime.getTime() - 60 * 1000);
    const oneHourAgo = new Date(currentTime.getTime() - 60 * 60 * 1000);
    const oneDayAgo = new Date(currentTime.getTime() - 24 * 60 * 60 * 1000);
    const oneMonthAgo = new Date(currentTime.getTime() - 30 * 24 * 60 * 60 * 1000);

    const stmt = this.db.prepare(`
      SELECT * FROM usage_records 
      WHERE model_id = ? AND api_key_id = ? AND (
        (window_duration = '1min' AND window_start >= ?) OR
        (window_duration = '1hour' AND window_start >= ?) OR
        (window_duration = '1day' AND window_start >= ?) OR
        (window_duration = '1month' AND window_start >= ?)
      )
      ORDER BY window_duration, window_start DESC
    `);

    const rows = stmt.all(
      modelId,
      apiKeyId,
      oneMinuteAgo.toISOString(),
      oneHourAgo.toISOString(),
      oneDayAgo.toISOString(),
      oneMonthAgo.toISOString()
    ) as any[];

    return rows.map(row => this.mapRowToUsageRecord(row));
  }

  async update(id: string, data: Partial<Omit<UsageRecord, 'id' | 'modelId' | 'apiKeyId' | 'windowStart' | 'windowDuration' | 'updatedAt'>>): Promise<UsageRecord | null> {
    const current = await this.findById(id);
    if (!current) return null;

    const updateFields: string[] = [];
    const updateValues: any[] = [];

    if (data.requestCount !== undefined) {
      updateFields.push('request_count = ?');
      updateValues.push(data.requestCount);
    }

    if (data.tokenCount !== undefined) {
      updateFields.push('token_count = ?');
      updateValues.push(data.tokenCount);
    }

    if (updateFields.length === 0) return current;

    updateFields.push('updated_at = ?');
    updateValues.push(new Date().toISOString());
    updateValues.push(id);

    const sql = `UPDATE usage_records SET ${updateFields.join(', ')} WHERE id = ?`;
    const stmt = this.db.prepare(sql);
    stmt.run(...updateValues);

    return this.findById(id);
  }

  async incrementUsage(
    modelId: string,
    apiKeyId: string,
    windowStart: Date,
    windowDuration: TimeWindow,
    requestCount: number = 1,
    tokenCount: number = 0
  ): Promise<UsageRecord> {
    const existing = await this.findByModelApiKeyWindow(modelId, apiKeyId, windowStart, windowDuration);

    if (existing) {
      const updatedRecord = await this.update(existing.id, {
        requestCount: existing.requestCount + requestCount,
        tokenCount: existing.tokenCount + tokenCount
      });
      return updatedRecord!;
    } else {
      return this.create({
        modelId,
        apiKeyId,
        requestCount,
        tokenCount,
        windowStart,
        windowDuration
      });
    }
  }

  async delete(id: string): Promise<boolean> {
    const stmt = this.db.prepare('DELETE FROM usage_records WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }

  async deleteOldRecords(cutoffDate: Date): Promise<number> {
    const stmt = this.db.prepare(`
      DELETE FROM usage_records 
      WHERE window_start < ? OR updated_at < ?
    `);
    
    const result = stmt.run(cutoffDate.toISOString(), cutoffDate.toISOString());
    return result.changes;
  }

  private async findById(id: string): Promise<UsageRecord | null> {
    const stmt = this.db.prepare('SELECT * FROM usage_records WHERE id = ?');
    const row = stmt.get(id) as any;
    if (!row) return null;
    return this.mapRowToUsageRecord(row);
  }

  private mapRowToUsageRecord(row: any): UsageRecord {
    return {
      id: row.id,
      modelId: row.model_id,
      apiKeyId: row.api_key_id,
      requestCount: row.request_count,
      tokenCount: row.token_count,
      windowStart: new Date(row.window_start),
      windowDuration: row.window_duration as TimeWindow,
      updatedAt: new Date(row.updated_at)
    };
  }
}