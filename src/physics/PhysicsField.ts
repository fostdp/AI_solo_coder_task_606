import type { FieldData, IPhysicsField } from '@/types';

export abstract class PhysicsField<T> implements IPhysicsField<T> {
  protected _name: string;
  protected _data: T[][];
  protected _timestamp: number;
  protected _size: number;
  protected _initialized: boolean;

  constructor(name: string, size: number) {
    this._name = name;
    this._size = size;
    this._data = [];
    this._timestamp = 0;
    this._initialized = false;
  }

  get name(): string {
    return this._name;
  }

  get initialized(): boolean {
    return this._initialized;
  }

  abstract initialize(seed?: number): void;

  abstract step(dt: number, couplingData?: Record<string, unknown>): void;

  getData(): FieldData<T> {
    return {
      data: this._data.map((row) => [...row]),
      timestamp: this._timestamp,
    };
  }

  getValueAt(x: number, y: number): T {
    if (y >= 0 && y < this._size && x >= 0 && x < this._size) {
      return this._data[y][x];
    }
    throw new Error(`Coordinates (${x}, ${y}) out of bounds`);
  }

  protected initializeData(defaultValue: T): void {
    this._data = [];
    for (let y = 0; y < this._size; y++) {
      const row: T[] = [];
      for (let x = 0; x < this._size; x++) {
        row.push({ ...defaultValue } as T);
      }
      this._data.push(row);
    }
    this._initialized = true;
  }

  protected updateTimestamp(dt: number): void {
    this._timestamp += dt;
  }

  protected isInBounds(x: number, y: number): boolean {
    return x >= 0 && x < this._size && y >= 0 && y < this._size;
  }
}

export abstract class ScalarField<T> extends PhysicsField<T> {
  protected calculateLaplacian(field: number[][], x: number, y: number): number {
    if (!this.isInBounds(x, y)) return 0;

    const val = field[y][x];
    let sum = 0;
    let count = 0;

    if (this.isInBounds(x - 1, y)) {
      sum += field[y][x - 1] - val;
      count++;
    }
    if (this.isInBounds(x + 1, y)) {
      sum += field[y][x + 1] - val;
      count++;
    }
    if (this.isInBounds(x, y - 1)) {
      sum += field[y - 1][x] - val;
      count++;
    }
    if (this.isInBounds(x, y + 1)) {
      sum += field[y + 1][x] - val;
      count++;
    }

    return sum / Math.max(count, 1);
  }

  protected calculateGradientX(field: number[][], x: number, y: number): number {
    if (!this.isInBounds(x, y)) return 0;

    let left = this.isInBounds(x - 1, y) ? field[y][x - 1] : field[y][x];
    let right = this.isInBounds(x + 1, y) ? field[y][x + 1] : field[y][x];

    return (right - left) / 2;
  }

  protected calculateGradientY(field: number[][], x: number, y: number): number {
    if (!this.isInBounds(x, y)) return 0;

    let top = this.isInBounds(x, y - 1) ? field[y - 1][x] : field[y][x];
    let bottom = this.isInBounds(x, y + 1) ? field[y + 1][x] : field[y][x];

    return (bottom - top) / 2;
  }
}
