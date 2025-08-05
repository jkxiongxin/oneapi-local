import { v4 as uuidv4 } from 'uuid';
import { AggregationModel, ModelApiKeyPair, RoutingStrategy } from '../types';
import { getDatabase } from '../database';

export class AggregationModelDB {
  private db = getDatabase();

  async create(data: Omit<AggregationModel, 'id' | 'createdAt' | 'updatedAt' | 'modelApiKeyPairs'>): Promise<AggregationModel> {
    const id = uuidv4();
    const now = new Date();
    
    const stmt = this.db.prepare(`
      INSERT INTO aggregation_models (id, name, routing_strategy, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      data.name,
      data.routingStrategy,
      data.isActive ? 1 : 0,
      now.toISOString(),
      now.toISOString()
    );

    return {
      id,
      name: data.name,
      routingStrategy: data.routingStrategy,
      modelApiKeyPairs: [],
      isActive: data.isActive,
      createdAt: now,
      updatedAt: now
    };
  }

  async findById(id: string): Promise<AggregationModel | null> {
    const stmt = this.db.prepare(`
      SELECT * FROM aggregation_models WHERE id = ?
    `);

    const row = stmt.get(id) as any;
    if (!row) return null;

    const aggregation = this.mapRowToAggregation(row);
    aggregation.modelApiKeyPairs = await this.getModelApiKeyPairs(id);
    return aggregation;
  }

  async findByName(name: string): Promise<AggregationModel | null> {
    const stmt = this.db.prepare(`
      SELECT * FROM aggregation_models WHERE name = ?
    `);

    const row = stmt.get(name) as any;
    if (!row) return null;

    const aggregation = this.mapRowToAggregation(row);
    aggregation.modelApiKeyPairs = await this.getModelApiKeyPairs(aggregation.id);
    return aggregation;
  }

  async findAll(activeOnly: boolean = false): Promise<AggregationModel[]> {
    const sql = activeOnly
      ? 'SELECT * FROM aggregation_models WHERE is_active = 1 ORDER BY created_at DESC'
      : 'SELECT * FROM aggregation_models ORDER BY created_at DESC';

    const stmt = this.db.prepare(sql);
    const rows = stmt.all() as any[];

    const aggregations = await Promise.all(
      rows.map(async row => {
        const aggregation = this.mapRowToAggregation(row);
        aggregation.modelApiKeyPairs = await this.getModelApiKeyPairs(aggregation.id);
        return aggregation;
      })
    );

    return aggregations;
  }

  async update(id: string, data: Partial<Omit<AggregationModel, 'id' | 'createdAt' | 'updatedAt' | 'modelApiKeyPairs'>>): Promise<AggregationModel | null> {
    const current = await this.findById(id);
    if (!current) return null;

    const updateFields: string[] = [];
    const updateValues: any[] = [];

    if (data.name !== undefined) {
      updateFields.push('name = ?');
      updateValues.push(data.name);
    }

    if (data.routingStrategy !== undefined) {
      updateFields.push('routing_strategy = ?');
      updateValues.push(data.routingStrategy);
    }

    if (data.isActive !== undefined) {
      updateFields.push('is_active = ?');
      updateValues.push(data.isActive ? 1 : 0);
    }

    if (updateFields.length === 0) return current;

    updateFields.push('updated_at = ?');
    updateValues.push(new Date().toISOString());
    updateValues.push(id);

    const sql = `UPDATE aggregation_models SET ${updateFields.join(', ')} WHERE id = ?`;
    const stmt = this.db.prepare(sql);
    stmt.run(...updateValues);

    return this.findById(id);
  }

  async delete(id: string): Promise<boolean> {
    const stmt = this.db.prepare('DELETE FROM aggregation_models WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }

  async addModelApiKeyPair(
    aggregationId: string,
    modelId: string,
    apiKeyId: string,
    priority: number = 0
  ): Promise<ModelApiKeyPair> {
    const id = uuidv4();
    const now = new Date();

    const stmt = this.db.prepare(`
      INSERT INTO model_apikey_pairs (id, aggregation_id, model_id, api_key_id, priority, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      aggregationId,
      modelId,
      apiKeyId,
      priority,
      1,
      now.toISOString(),
      now.toISOString()
    );

    return {
      id,
      aggregationId,
      modelId,
      apiKeyId,
      priority,
      isActive: true,
      createdAt: now,
      updatedAt: now
    };
  }

  async updateModelApiKeyPair(
    id: string,
    data: Partial<Omit<ModelApiKeyPair, 'id' | 'aggregationId' | 'modelId' | 'apiKeyId' | 'createdAt' | 'updatedAt'>>
  ): Promise<ModelApiKeyPair | null> {
    const current = await this.findModelApiKeyPairById(id);
    if (!current) return null;

    const updateFields: string[] = [];
    const updateValues: any[] = [];

    if (data.priority !== undefined) {
      updateFields.push('priority = ?');
      updateValues.push(data.priority);
    }

    if (data.isActive !== undefined) {
      updateFields.push('is_active = ?');
      updateValues.push(data.isActive ? 1 : 0);
    }

    if (updateFields.length === 0) return current;

    updateFields.push('updated_at = ?');
    updateValues.push(new Date().toISOString());
    updateValues.push(id);

    const sql = `UPDATE model_apikey_pairs SET ${updateFields.join(', ')} WHERE id = ?`;
    const stmt = this.db.prepare(sql);
    stmt.run(...updateValues);

    return this.findModelApiKeyPairById(id);
  }

  async removeModelApiKeyPair(id: string): Promise<boolean> {
    const stmt = this.db.prepare('DELETE FROM model_apikey_pairs WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }

  async getAvailablePairs(aggregationId: string, activeOnly: boolean = true): Promise<ModelApiKeyPair[]> {
    const sql = activeOnly
      ? `
        SELECT p.* FROM model_apikey_pairs p
        JOIN models m ON p.model_id = m.id
        JOIN api_keys a ON p.api_key_id = a.id
        WHERE p.aggregation_id = ? AND p.is_active = 1 AND m.is_active = 1 AND a.is_active = 1
        ORDER BY p.priority DESC, p.created_at ASC
      `
      : `
        SELECT * FROM model_apikey_pairs 
        WHERE aggregation_id = ? 
        ORDER BY priority DESC, created_at ASC
      `;

    const stmt = this.db.prepare(sql);
    const rows = stmt.all(aggregationId) as any[];

    return rows.map(row => this.mapRowToModelApiKeyPair(row));
  }

  private async getModelApiKeyPairs(aggregationId: string): Promise<ModelApiKeyPair[]> {
    const stmt = this.db.prepare(`
      SELECT * FROM model_apikey_pairs 
      WHERE aggregation_id = ? 
      ORDER BY priority DESC, created_at ASC
    `);
    
    const rows = stmt.all(aggregationId) as any[];
    return rows.map(row => this.mapRowToModelApiKeyPair(row));
  }

  private async findModelApiKeyPairById(id: string): Promise<ModelApiKeyPair | null> {
    const stmt = this.db.prepare('SELECT * FROM model_apikey_pairs WHERE id = ?');
    const row = stmt.get(id) as any;
    if (!row) return null;
    return this.mapRowToModelApiKeyPair(row);
  }

  private mapRowToAggregation(row: any): AggregationModel {
    return {
      id: row.id,
      name: row.name,
      routingStrategy: row.routing_strategy as RoutingStrategy,
      modelApiKeyPairs: [],
      isActive: row.is_active === 1,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at)
    };
  }

  private mapRowToModelApiKeyPair(row: any): ModelApiKeyPair {
    return {
      id: row.id,
      aggregationId: row.aggregation_id,
      modelId: row.model_id,
      apiKeyId: row.api_key_id,
      priority: row.priority,
      isActive: row.is_active === 1,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at)
    };
  }
}