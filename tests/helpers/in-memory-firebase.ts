import { Timestamp as AdminTimestamp } from "firebase-admin/firestore";
import { setTestAdminOverrides } from "@/lib/firebase-admin";

type WhereFilterOp =
  | "=="
  | "!="
  | "<"
  | "<="
  | ">"
  | ">="
  | "in"
  | "not-in"
  | "array-contains"
  | "array-contains-any";

type OrderDirection = "asc" | "desc";

interface WhereClause {
  field: string;
  op: WhereFilterOp;
  value: unknown;
}

interface OrderByClause {
  field: string;
  direction: OrderDirection;
}

export class InMemoryTimestamp {
  public readonly seconds: number;
  public readonly nanoseconds: number;

  constructor(seconds: number, nanoseconds = 0) {
    this.seconds = Math.floor(seconds);
    this.nanoseconds = Math.floor(nanoseconds);
  }

  get _seconds(): number {
    return this.seconds;
  }

  get _nanoseconds(): number {
    return this.nanoseconds;
  }

  static now(): InMemoryTimestamp {
    return InMemoryTimestamp.fromMillis(Date.now());
  }

  static fromDate(date: Date): InMemoryTimestamp {
    return InMemoryTimestamp.fromMillis(date.getTime());
  }

  static fromMillis(ms: number): InMemoryTimestamp {
    const seconds = Math.floor(ms / 1000);
    const nanoseconds = (ms - seconds * 1000) * 1_000_000;
    return new InMemoryTimestamp(seconds, nanoseconds);
  }

  toMillis(): number {
    return this.seconds * 1000 + Math.floor(this.nanoseconds / 1_000_000);
  }

  toDate(): Date {
    return new Date(this.toMillis());
  }

  isEqual(other: unknown): boolean {
    if (!isTimestampLike(other)) {
      return false;
    }
    return toComparableTimestampMillis(other) === this.toMillis();
  }

  valueOf(): string {
    return `Timestamp(seconds=${this.seconds}, nanoseconds=${this.nanoseconds})`;
  }
}

class InMemoryServerTimestampSentinel {
  readonly __kind = "serverTimestamp";
}

class InMemoryIncrementSentinel {
  readonly __kind = "increment";
  constructor(public readonly operand: number) {}
}

class InMemoryDeleteSentinel {
  readonly __kind = "delete";
}

class InMemoryArrayUnionSentinel {
  readonly __kind = "arrayUnion";
  constructor(public readonly elements: unknown[]) {}
}

class InMemoryArrayRemoveSentinel {
  readonly __kind = "arrayRemove";
  constructor(public readonly elements: unknown[]) {}
}

export const InMemoryFieldValue = {
  serverTimestamp(): InMemoryServerTimestampSentinel {
    return new InMemoryServerTimestampSentinel();
  },
  increment(operand: number): InMemoryIncrementSentinel {
    return new InMemoryIncrementSentinel(operand);
  },
  delete(): InMemoryDeleteSentinel {
    return new InMemoryDeleteSentinel();
  },
  arrayUnion(...elements: unknown[]): InMemoryArrayUnionSentinel {
    return new InMemoryArrayUnionSentinel(elements);
  },
  arrayRemove(...elements: unknown[]): InMemoryArrayRemoveSentinel {
    return new InMemoryArrayRemoveSentinel(elements);
  },
};

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object") {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function isTimestampLike(value: unknown): boolean {
  if (!value || typeof value !== "object") {
    return false;
  }
  if (value instanceof InMemoryTimestamp || value instanceof AdminTimestamp) {
    return true;
  }
  const candidate = value as {
    toMillis?: unknown;
    seconds?: unknown;
    _seconds?: unknown;
  };
  return (
    typeof candidate.toMillis === "function" ||
    typeof candidate.seconds === "number" ||
    typeof candidate._seconds === "number"
  );
}

function toComparableTimestampMillis(value: unknown): number {
  if (value instanceof InMemoryTimestamp || value instanceof AdminTimestamp) {
    return value.toMillis();
  }
  const candidate = value as {
    toMillis?: () => number;
    seconds?: number;
    _seconds?: number;
    nanoseconds?: number;
    _nanoseconds?: number;
  };
  if (typeof candidate.toMillis === "function") {
    return candidate.toMillis();
  }
  const secs = candidate.seconds ?? candidate._seconds ?? 0;
  const nanos = candidate.nanoseconds ?? candidate._nanoseconds ?? 0;
  return secs * 1000 + Math.floor(nanos / 1_000_000);
}

function getConstructorName(value: unknown): string {
  if (!value || typeof value !== "object") {
    return "";
  }
  return (value as { constructor?: { name?: string } }).constructor?.name ?? "";
}

function isServerTimestampSentinel(value: unknown): boolean {
  return (
    value instanceof InMemoryServerTimestampSentinel ||
    getConstructorName(value) === "ServerTimestampTransform"
  );
}

function getIncrementOperand(value: unknown): number | null {
  if (value instanceof InMemoryIncrementSentinel) {
    return value.operand;
  }
  if (getConstructorName(value) === "NumericIncrementTransform") {
    const operand = (value as { operand?: unknown }).operand;
    return typeof operand === "number" ? operand : 0;
  }
  return null;
}

function isDeleteSentinel(value: unknown): boolean {
  return (
    value instanceof InMemoryDeleteSentinel ||
    getConstructorName(value) === "DeleteTransform"
  );
}

function getArrayUnionElements(value: unknown): unknown[] | null {
  if (value instanceof InMemoryArrayUnionSentinel) {
    return value.elements;
  }
  if (getConstructorName(value) === "ArrayUnionTransform") {
    const elements = (value as { elements?: unknown }).elements;
    return Array.isArray(elements) ? elements : [];
  }
  return null;
}

function getArrayRemoveElements(value: unknown): unknown[] | null {
  if (value instanceof InMemoryArrayRemoveSentinel) {
    return value.elements;
  }
  if (getConstructorName(value) === "ArrayRemoveTransform") {
    const elements = (value as { elements?: unknown }).elements;
    return Array.isArray(elements) ? elements : [];
  }
  return null;
}

function cloneStoredValue(value: unknown): unknown {
  if (value === null || value === undefined) {
    return value;
  }
  if (isTimestampLike(value)) {
    return InMemoryTimestamp.fromMillis(toComparableTimestampMillis(value));
  }
  if (value instanceof Date) {
    return InMemoryTimestamp.fromDate(value);
  }
  if (Array.isArray(value)) {
    return value.map(cloneStoredValue);
  }
  if (isPlainRecord(value)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) {
        out[k] = cloneStoredValue(v);
      }
    }
    return out;
  }
  return value;
}

function resolveFieldValue(incoming: unknown, existing: unknown): unknown {
  if (isServerTimestampSentinel(incoming)) {
    return InMemoryTimestamp.now();
  }
  const inc = getIncrementOperand(incoming);
  if (inc !== null) {
    const base = typeof existing === "number" ? existing : 0;
    return base + inc;
  }
  const unionEls = getArrayUnionElements(incoming);
  if (unionEls !== null) {
    const current = Array.isArray(existing) ? [...existing] : [];
    for (const el of unionEls) {
      if (!current.some((item) => deepValuesEqual(item, el))) {
        current.push(cloneStoredValue(el));
      }
    }
    return current;
  }
  const removeEls = getArrayRemoveElements(incoming);
  if (removeEls !== null) {
    const current = Array.isArray(existing) ? [...existing] : [];
    return current.filter(
      (item) => !removeEls.some((rem) => deepValuesEqual(item, rem)),
    );
  }
  if (isTimestampLike(incoming)) {
    return InMemoryTimestamp.fromMillis(toComparableTimestampMillis(incoming));
  }
  if (incoming instanceof Date) {
    return InMemoryTimestamp.fromDate(incoming);
  }
  if (Array.isArray(incoming)) {
    return incoming.map((item) => resolveFieldValue(item, undefined));
  }
  if (isPlainRecord(incoming)) {
    const existingObj = isPlainRecord(existing) ? existing : {};
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(incoming)) {
      if (v === undefined || isDeleteSentinel(v)) {
        continue;
      }
      out[k] = resolveFieldValue(v, existingObj[k]);
    }
    return out;
  }
  return incoming;
}

function mergeObjects(
  base: Record<string, unknown>,
  incoming: Record<string, unknown>,
): Record<string, unknown> {
  const result = cloneStoredValue(base) as Record<string, unknown>;
  for (const [key, val] of Object.entries(incoming)) {
    if (val === undefined) {
      continue;
    }
    if (isDeleteSentinel(val)) {
      delete result[key];
      continue;
    }
    if (isPlainRecord(val) && isPlainRecord(result[key])) {
      result[key] = mergeObjects(result[key] as Record<string, unknown>, val);
    } else {
      result[key] = resolveFieldValue(val, result[key]);
    }
  }
  return result;
}

function setNestedField(
  target: Record<string, unknown>,
  dottedPath: string,
  rawValue: unknown,
): void {
  const parts = dottedPath.split(".");
  let cursor: Record<string, unknown> = target;
  for (let i = 0; i < parts.length - 1; i++) {
    const segment = parts[i];
    if (!isPlainRecord(cursor[segment])) {
      cursor[segment] = {};
    }
    cursor = cursor[segment] as Record<string, unknown>;
  }
  const leaf = parts[parts.length - 1];
  if (isDeleteSentinel(rawValue)) {
    delete cursor[leaf];
  } else {
    cursor[leaf] = resolveFieldValue(rawValue, cursor[leaf]);
  }
}

function getNestedField(
  obj: Record<string, unknown> | undefined,
  dottedPath: string,
): unknown {
  if (!obj) {
    return undefined;
  }
  if (dottedPath in obj) {
    return obj[dottedPath];
  }
  const parts = dottedPath.split(".");
  let cursor: unknown = obj;
  for (const part of parts) {
    if (!cursor || typeof cursor !== "object") {
      return undefined;
    }
    cursor = (cursor as Record<string, unknown>)[part];
  }
  return cursor;
}

function normalizeComparable(value: unknown): unknown {
  if (isTimestampLike(value)) {
    return toComparableTimestampMillis(value);
  }
  if (value instanceof Date) {
    return value.getTime();
  }
  return value;
}

function deepValuesEqual(a: unknown, b: unknown): boolean {
  const na = normalizeComparable(a);
  const nb = normalizeComparable(b);
  if (na === nb) {
    return true;
  }
  if (Array.isArray(na) && Array.isArray(nb)) {
    return (
      na.length === nb.length &&
      na.every((item, idx) => deepValuesEqual(item, nb[idx]))
    );
  }
  if (isPlainRecord(na) && isPlainRecord(nb)) {
    const keysA = Object.keys(na);
    const keysB = Object.keys(nb);
    if (keysA.length !== keysB.length) {
      return false;
    }
    return keysA.every((k) => deepValuesEqual(na[k], nb[k]));
  }
  return false;
}

function compareValues(a: unknown, b: unknown): number {
  const na = normalizeComparable(a);
  const nb = normalizeComparable(b);

  if (na === nb) return 0;
  if (na === undefined || na === null) return -1;
  if (nb === undefined || nb === null) return 1;
  if (typeof na === "number" && typeof nb === "number") {
    return na - nb;
  }
  if (typeof na === "boolean" && typeof nb === "boolean") {
    return na === nb ? 0 : na ? 1 : -1;
  }
  return String(na).localeCompare(String(nb));
}

function matchesWhereClause(
  docData: Record<string, unknown>,
  clause: WhereClause,
): boolean {
  const fieldVal = getNestedField(docData, clause.field);
  const targetVal = clause.value;

  switch (clause.op) {
    case "==":
      return deepValuesEqual(fieldVal, targetVal);
    case "!=":
      return fieldVal !== undefined && !deepValuesEqual(fieldVal, targetVal);
    case "<":
      return (
        fieldVal !== undefined &&
        fieldVal !== null &&
        compareValues(fieldVal, targetVal) < 0
      );
    case "<=":
      return (
        fieldVal !== undefined &&
        fieldVal !== null &&
        compareValues(fieldVal, targetVal) <= 0
      );
    case ">":
      return (
        fieldVal !== undefined &&
        fieldVal !== null &&
        compareValues(fieldVal, targetVal) > 0
      );
    case ">=":
      return (
        fieldVal !== undefined &&
        fieldVal !== null &&
        compareValues(fieldVal, targetVal) >= 0
      );
    case "in":
      return (
        Array.isArray(targetVal) &&
        targetVal.some((item) => deepValuesEqual(fieldVal, item))
      );
    case "not-in":
      return (
        fieldVal !== undefined &&
        Array.isArray(targetVal) &&
        !targetVal.some((item) => deepValuesEqual(fieldVal, item))
      );
    case "array-contains":
      return (
        Array.isArray(fieldVal) &&
        fieldVal.some((item) => deepValuesEqual(item, targetVal))
      );
    case "array-contains-any":
      return (
        Array.isArray(fieldVal) &&
        Array.isArray(targetVal) &&
        targetVal.some((target) =>
          fieldVal.some((item) => deepValuesEqual(item, target)),
        )
      );
  }
}

function normalizePath(rawPath: string): string {
  return rawPath.replace(/^\/+|\/+$/g, "");
}

function generateAutoId(): string {
  return `doc_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}

export class InMemoryDocumentSnapshot {
  public readonly id: string;
  public readonly ref: InMemoryDocumentReference;
  private readonly rawData: Record<string, unknown> | undefined;

  constructor(
    ref: InMemoryDocumentReference,
    data: Record<string, unknown> | undefined,
  ) {
    this.id = ref.id;
    this.ref = ref;
    this.rawData = data
      ? (cloneStoredValue(data) as Record<string, unknown>)
      : undefined;
  }

  get exists(): boolean {
    return this.rawData !== undefined;
  }

  data(): Record<string, unknown> | undefined {
    if (!this.rawData) {
      return undefined;
    }
    return cloneStoredValue(this.rawData) as Record<string, unknown>;
  }

  get(fieldPath: string): unknown {
    return getNestedField(this.rawData, fieldPath);
  }
}

export class InMemoryQuerySnapshot {
  public readonly docs: InMemoryDocumentSnapshot[];

  constructor(docs: InMemoryDocumentSnapshot[]) {
    this.docs = docs;
  }

  get empty(): boolean {
    return this.docs.length === 0;
  }

  get size(): number {
    return this.docs.length;
  }

  forEach(callback: (doc: InMemoryDocumentSnapshot) => void): void {
    for (const doc of this.docs) {
      callback(doc);
    }
  }
}

export class InMemoryAggregateQuery {
  constructor(private readonly query: InMemoryQuery) {}

  async get(): Promise<{ data: () => { count: number } }> {
    const snap = await this.query.get();
    const total = snap.size;
    return {
      data: () => ({ count: total }),
    };
  }
}

export class InMemoryQuery {
  constructor(
    protected readonly db: InMemoryFirestore,
    protected readonly pathOrGroup: string,
    protected readonly isGroup: boolean,
    protected readonly whereClauses: WhereClause[] = [],
    protected readonly orderByClauses: OrderByClause[] = [],
    protected readonly limitCount: number | null = null,
    protected readonly startAfterCursor: InMemoryDocumentSnapshot | unknown[] | null = null,
  ) {}

  where(field: string, op: WhereFilterOp, value: unknown): InMemoryQuery {
    return new InMemoryQuery(
      this.db,
      this.pathOrGroup,
      this.isGroup,
      [...this.whereClauses, { field, op, value }],
      this.orderByClauses,
      this.limitCount,
      this.startAfterCursor,
    );
  }

  orderBy(field: string, direction: OrderDirection = "asc"): InMemoryQuery {
    return new InMemoryQuery(
      this.db,
      this.pathOrGroup,
      this.isGroup,
      this.whereClauses,
      [...this.orderByClauses, { field, direction }],
      this.limitCount,
      this.startAfterCursor,
    );
  }

  limit(n: number): InMemoryQuery {
    return new InMemoryQuery(
      this.db,
      this.pathOrGroup,
      this.isGroup,
      this.whereClauses,
      this.orderByClauses,
      n,
      this.startAfterCursor,
    );
  }

  startAfter(
    snapshotOrValue: InMemoryDocumentSnapshot | unknown,
    ...moreValues: unknown[]
  ): InMemoryQuery {
    const cursor =
      snapshotOrValue instanceof InMemoryDocumentSnapshot
        ? snapshotOrValue
        : [snapshotOrValue, ...moreValues];
    return new InMemoryQuery(
      this.db,
      this.pathOrGroup,
      this.isGroup,
      this.whereClauses,
      this.orderByClauses,
      this.limitCount,
      cursor,
    );
  }

  count(): InMemoryAggregateQuery {
    return new InMemoryAggregateQuery(this);
  }

  async get(
    storeOverride?: Map<string, Record<string, unknown>>,
  ): Promise<InMemoryQuerySnapshot> {
    const entries = this.db._queryRawEntries(
      this.pathOrGroup,
      this.isGroup,
      storeOverride,
    );

    let filtered = entries.filter((entry) =>
      this.whereClauses.every((clause) =>
        matchesWhereClause(entry.data, clause),
      ),
    );

    if (this.orderByClauses.length > 0) {
      filtered = [...filtered].sort((a, b) => {
        for (const clause of this.orderByClauses) {
          const valA = getNestedField(a.data, clause.field);
          const valB = getNestedField(b.data, clause.field);
          const cmp = compareValues(valA, valB);
          if (cmp !== 0) {
            return clause.direction === "desc" ? -cmp : cmp;
          }
        }
        return a.path.localeCompare(b.path);
      });
    }

    if (this.startAfterCursor !== null) {
      if (this.startAfterCursor instanceof InMemoryDocumentSnapshot) {
        const cursorPath = this.startAfterCursor.ref.path;
        const idx = filtered.findIndex((entry) => entry.path === cursorPath);
        if (idx >= 0) {
          filtered = filtered.slice(idx + 1);
        }
      } else if (
        Array.isArray(this.startAfterCursor) &&
        this.orderByClauses.length > 0
      ) {
        const cursorValues = this.startAfterCursor;
        const primaryClause = this.orderByClauses[0];
        filtered = filtered.filter((entry) => {
          const entryVal = getNestedField(entry.data, primaryClause.field);
          const cmp = compareValues(entryVal, cursorValues[0]);
          return primaryClause.direction === "desc" ? cmp < 0 : cmp > 0;
        });
      }
    }

    if (this.limitCount !== null && this.limitCount >= 0) {
      filtered = filtered.slice(0, this.limitCount);
    }

    const snapshots = filtered.map(
      (entry) =>
        new InMemoryDocumentSnapshot(this.db.doc(entry.path), entry.data),
    );
    return new InMemoryQuerySnapshot(snapshots);
  }
}

export class InMemoryCollectionReference extends InMemoryQuery {
  public readonly id: string;
  public readonly path: string;

  constructor(db: InMemoryFirestore, rawPath: string) {
    const normalized = normalizePath(rawPath);
    super(db, normalized, false);
    this.path = normalized;
    const segments = normalized.split("/");
    this.id = segments[segments.length - 1] ?? "";
  }

  get parent(): InMemoryDocumentReference | null {
    const segments = this.path.split("/");
    if (segments.length < 2) {
      return null;
    }
    return this.db.doc(segments.slice(0, -1).join("/"));
  }

  doc(docId?: string): InMemoryDocumentReference {
    const resolvedId = docId && docId.trim() ? docId.trim() : generateAutoId();
    return new InMemoryDocumentReference(this.db, `${this.path}/${resolvedId}`);
  }

  async add(data: Record<string, unknown>): Promise<InMemoryDocumentReference> {
    const ref = this.doc();
    await ref.set(data);
    return ref;
  }
}

export class InMemoryDocumentReference {
  public readonly id: string;
  public readonly path: string;

  constructor(
    private readonly db: InMemoryFirestore,
    rawPath: string,
  ) {
    const normalized = normalizePath(rawPath);
    this.path = normalized;
    const segments = normalized.split("/");
    this.id = segments[segments.length - 1] ?? "";
  }

  get parent(): InMemoryCollectionReference {
    const segments = this.path.split("/");
    return this.db.collection(segments.slice(0, -1).join("/"));
  }

  collection(collectionPath: string): InMemoryCollectionReference {
    return new InMemoryCollectionReference(
      this.db,
      `${this.path}/${normalizePath(collectionPath)}`,
    );
  }

  async get(): Promise<InMemoryDocumentSnapshot> {
    return this.db._getDocSnapshot(this.path);
  }

  async set(
    data: Record<string, unknown>,
    options?: { merge?: boolean },
  ): Promise<void> {
    this.db._setDoc(this.path, data, options);
  }

  async create(data: Record<string, unknown>): Promise<void> {
    this.db._createDoc(this.path, data);
  }

  async update(data: Record<string, unknown>): Promise<void> {
    this.db._updateDoc(this.path, data);
  }

  async delete(): Promise<void> {
    this.db._deleteDoc(this.path);
  }
}

export class InMemoryTransaction {
  private readonly workingStore: Map<string, Record<string, unknown>>;

  constructor(
    private readonly db: InMemoryFirestore,
    initialSnapshot: Map<string, Record<string, unknown>>,
  ) {
    this.workingStore = new Map<string, Record<string, unknown>>();
    for (const [path, data] of initialSnapshot.entries()) {
      this.workingStore.set(
        path,
        cloneStoredValue(data) as Record<string, unknown>,
      );
    }
  }

  get(ref: InMemoryDocumentReference): Promise<InMemoryDocumentSnapshot>;
  get(query: InMemoryQuery): Promise<InMemoryQuerySnapshot>;
  async get(
    refOrQuery: InMemoryDocumentReference | InMemoryQuery,
  ): Promise<InMemoryDocumentSnapshot | InMemoryQuerySnapshot> {
    if (refOrQuery instanceof InMemoryDocumentReference) {
      const data = this.workingStore.get(refOrQuery.path);
      return new InMemoryDocumentSnapshot(refOrQuery, data);
    }
    return refOrQuery.get(this.workingStore);
  }

  set(
    ref: InMemoryDocumentReference,
    data: Record<string, unknown>,
    options?: { merge?: boolean },
  ): this {
    this.db._setDoc(ref.path, data, options, this.workingStore);
    return this;
  }

  create(ref: InMemoryDocumentReference, data: Record<string, unknown>): this {
    this.db._createDoc(ref.path, data, this.workingStore);
    return this;
  }

  update(ref: InMemoryDocumentReference, data: Record<string, unknown>): this {
    this.db._updateDoc(ref.path, data, this.workingStore);
    return this;
  }

  delete(ref: InMemoryDocumentReference): this {
    this.db._deleteDoc(ref.path, this.workingStore);
    return this;
  }

  _getWorkingStore(): Map<string, Record<string, unknown>> {
    return this.workingStore;
  }
}

export class InMemoryWriteBatch {
  private readonly ops: Array<() => void> = [];

  constructor(private readonly db: InMemoryFirestore) {}

  set(
    ref: InMemoryDocumentReference,
    data: Record<string, unknown>,
    options?: { merge?: boolean },
  ): this {
    this.ops.push(() => this.db._setDoc(ref.path, data, options));
    return this;
  }

  create(ref: InMemoryDocumentReference, data: Record<string, unknown>): this {
    this.ops.push(() => this.db._createDoc(ref.path, data));
    return this;
  }

  update(ref: InMemoryDocumentReference, data: Record<string, unknown>): this {
    this.ops.push(() => this.db._updateDoc(ref.path, data));
    return this;
  }

  delete(ref: InMemoryDocumentReference): this {
    this.ops.push(() => this.db._deleteDoc(ref.path));
    return this;
  }

  async commit(): Promise<void> {
    for (const op of this.ops) {
      op();
    }
  }
}

export class InMemoryFirestore {
  private store = new Map<string, Record<string, unknown>>();
  private txChain: Promise<unknown> = Promise.resolve();

  collection(collectionPath: string): InMemoryCollectionReference {
    return new InMemoryCollectionReference(this, collectionPath);
  }

  doc(docPath: string): InMemoryDocumentReference {
    return new InMemoryDocumentReference(this, docPath);
  }

  collectionGroup(collectionId: string): InMemoryQuery {
    return new InMemoryQuery(this, collectionId, true);
  }

  async getAll(
    ...refs: InMemoryDocumentReference[]
  ): Promise<InMemoryDocumentSnapshot[]> {
    return refs.map((ref) => this._getDocSnapshot(ref.path));
  }

  batch(): InMemoryWriteBatch {
    return new InMemoryWriteBatch(this);
  }

  async runTransaction<T>(
    updateFunction: (tx: InMemoryTransaction) => Promise<T>,
  ): Promise<T> {
    // Serialize transactions so concurrent booking/slug tests execute deterministically.
    const run = this.txChain.then(async () => {
      const tx = new InMemoryTransaction(this, this.store);
      const result = await updateFunction(tx);
      this.store = tx._getWorkingStore();
      return result;
    });
    this.txChain = run.catch(() => undefined);
    return run;
  }

  seed(docPath: string, data: Record<string, unknown>): void {
    this._setDoc(normalizePath(docPath), data);
  }

  dump(docPath: string): Record<string, unknown> | undefined {
    const raw = this.store.get(normalizePath(docPath));
    return raw ? (cloneStoredValue(raw) as Record<string, unknown>) : undefined;
  }

  clear(): void {
    this.store.clear();
  }

  _getDocSnapshot(docPath: string): InMemoryDocumentSnapshot {
    const normalized = normalizePath(docPath);
    const data = this.store.get(normalized);
    return new InMemoryDocumentSnapshot(this.doc(normalized), data);
  }

  _setDoc(
    docPath: string,
    data: Record<string, unknown>,
    options?: { merge?: boolean },
    targetStore: Map<string, Record<string, unknown>> = this.store,
  ): void {
    const normalized = normalizePath(docPath);
    if (options?.merge) {
      const existing = targetStore.get(normalized) ?? {};
      targetStore.set(normalized, mergeObjects(existing, data));
      return;
    }
    const resolved = resolveFieldValue(data, {}) as Record<string, unknown>;
    targetStore.set(normalized, resolved);
  }

  _createDoc(
    docPath: string,
    data: Record<string, unknown>,
    targetStore: Map<string, Record<string, unknown>> = this.store,
  ): void {
    const normalized = normalizePath(docPath);
    if (targetStore.has(normalized)) {
      const err = new Error(`Document already exists at ${normalized}`) as Error & {
        code?: string | number;
      };
      err.code = "ALREADY_EXISTS";
      throw err;
    }
    const resolved = resolveFieldValue(data, {}) as Record<string, unknown>;
    targetStore.set(normalized, resolved);
  }

  _updateDoc(
    docPath: string,
    data: Record<string, unknown>,
    targetStore: Map<string, Record<string, unknown>> = this.store,
  ): void {
    const normalized = normalizePath(docPath);
    const existing = targetStore.get(normalized);
    if (!existing) {
      const err = new Error(`Document not found at ${normalized}`) as Error & {
        code?: string | number;
      };
      err.code = "NOT_FOUND";
      throw err;
    }
    const next = cloneStoredValue(existing) as Record<string, unknown>;
    for (const [key, value] of Object.entries(data)) {
      if (value === undefined) {
        continue;
      }
      if (key.includes(".")) {
        setNestedField(next, key, value);
      } else if (isDeleteSentinel(value)) {
        delete next[key];
      } else {
        next[key] = resolveFieldValue(value, next[key]);
      }
    }
    targetStore.set(normalized, next);
  }

  _deleteDoc(
    docPath: string,
    targetStore: Map<string, Record<string, unknown>> = this.store,
  ): void {
    targetStore.delete(normalizePath(docPath));
  }

  _queryRawEntries(
    pathOrGroup: string,
    isGroup: boolean,
    sourceStore: Map<string, Record<string, unknown>> = this.store,
  ): Array<{ path: string; data: Record<string, unknown> }> {
    const results: Array<{ path: string; data: Record<string, unknown> }> = [];
    const normalizedTarget = normalizePath(pathOrGroup);

    for (const [docPath, data] of sourceStore.entries()) {
      const segments = docPath.split("/");
      const parentCollection = segments.slice(0, -1).join("/");
      const collectionName = segments[segments.length - 2] ?? "";

      const matched = isGroup
        ? collectionName === normalizedTarget
        : parentCollection === normalizedTarget;

      if (matched) {
        results.push({
          path: docPath,
          data: cloneStoredValue(data) as Record<string, unknown>,
        });
      }
    }

    return results;
  }
}

export interface InMemoryAuthUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
  displayName?: string;
  revoked?: boolean;
}

export class InMemoryAuth {
  private usersByUid = new Map<string, InMemoryAuthUser>();
  private usersByEmail = new Map<string, InMemoryAuthUser>();
  private tokenToUid = new Map<string, string>();

  seedUser(
    input: Omit<InMemoryAuthUser, "emailVerified" | "name"> & {
      emailVerified?: boolean;
      name?: string;
      token?: string;
    },
  ): string {
    const normalizedEmail = input.email.trim().toLowerCase();
    const user: InMemoryAuthUser = {
      uid: input.uid,
      email: normalizedEmail,
      emailVerified: input.emailVerified ?? true,
      name: input.name ?? input.displayName ?? "Test User",
      displayName: input.displayName ?? input.name ?? "Test User",
      revoked: input.revoked ?? false,
    };

    this.usersByUid.set(user.uid, user);
    this.usersByEmail.set(normalizedEmail, user);

    const token = input.token ?? `token-${user.uid}`;
    this.tokenToUid.set(token, user.uid);
    return token;
  }

  revokeUser(uid: string): void {
    const user = this.usersByUid.get(uid);
    if (user) {
      user.revoked = true;
    }
  }

  clear(): void {
    this.usersByUid.clear();
    this.usersByEmail.clear();
    this.tokenToUid.clear();
  }

  async verifyIdToken(
    token: string,
    checkRevoked = false,
  ): Promise<{
    uid: string;
    email: string;
    email_verified: boolean;
    name: string;
  }> {
    const uid = this.tokenToUid.get(token);
    if (!uid) {
      const err = new Error("Invalid ID token") as Error & { code?: string };
      err.code = "auth/argument-error";
      throw err;
    }

    const user = this.usersByUid.get(uid);
    if (!user) {
      const err = new Error("User not found") as Error & { code?: string };
      err.code = "auth/user-not-found";
      throw err;
    }

    if (checkRevoked && user.revoked) {
      const err = new Error("Token has been revoked") as Error & {
        code?: string;
      };
      err.code = "auth/id-token-revoked";
      throw err;
    }

    return {
      uid: user.uid,
      email: user.email,
      email_verified: user.emailVerified,
      name: user.name,
    };
  }

  async getUserByEmail(email: string): Promise<{
    uid: string;
    email: string;
    emailVerified: boolean;
    displayName: string;
  }> {
    const normalized = email.trim().toLowerCase();
    const user = this.usersByEmail.get(normalized);
    if (!user) {
      const err = new Error("No user record found") as Error & {
        code?: string;
      };
      err.code = "auth/user-not-found";
      throw err;
    }
    return {
      uid: user.uid,
      email: user.email,
      emailVerified: user.emailVerified,
      displayName: user.displayName ?? user.name,
    };
  }

  async getUser(uid: string): Promise<{
    uid: string;
    email: string;
    emailVerified: boolean;
    displayName: string;
  }> {
    const user = this.usersByUid.get(uid);
    if (!user) {
      const err = new Error("No user record found") as Error & {
        code?: string;
      };
      err.code = "auth/user-not-found";
      throw err;
    }
    return {
      uid: user.uid,
      email: user.email,
      emailVerified: user.emailVerified,
      displayName: user.displayName ?? user.name,
    };
  }
}

export function createTestFirebaseEnvironment(): {
  db: InMemoryFirestore;
  auth: InMemoryAuth;
  reset: () => void;
  teardown: () => void;
} {
  const db = new InMemoryFirestore();
  const auth = new InMemoryAuth();

  setTestAdminOverrides({ db, auth });

  return {
    db,
    auth,
    reset: () => {
      db.clear();
      auth.clear();
      setTestAdminOverrides({ db, auth });
    },
    teardown: () => {
      db.clear();
      auth.clear();
      setTestAdminOverrides(null);
    },
  };
}
