export interface PendingConfirmation {
  id: string;
  toolName: string;
  detail: string;
  createdAt: number;
  resolve: (confirmed: boolean) => void;
}

export interface ConfirmRegistry {
  create(
    toolName: string,
    detail: string,
  ): { pendingId: string; promise: Promise<boolean> };
  confirm(pendingId: string): void;
  reject(pendingId: string): void;
  list(): PendingConfirmation[];
  subscribe(fn: () => void): () => void;
  clearAll(): void;
}

export function createConfirmRegistry(): ConfirmRegistry {
  const pending = new Map<string, PendingConfirmation>();
  const subs = new Set<() => void>();
  let counter = 0;

  const notify = (): void => {
    for (const fn of [...subs]) fn();
  };

  const settle = (pendingId: string, confirmed: boolean): void => {
    const entry = pending.get(pendingId);
    if (!entry) return;
    entry.resolve(confirmed);
    pending.delete(pendingId);
    notify();
  };

  return {
    create(toolName, detail) {
      counter += 1;
      const pendingId = `c-${counter}`;
      let resolve!: (confirmed: boolean) => void;
      const promise = new Promise<boolean>((res) => {
        resolve = res;
      });
      pending.set(pendingId, {
        id: pendingId,
        toolName,
        detail,
        createdAt: Date.now(),
        resolve,
      });
      notify();
      return { pendingId, promise };
    },
    confirm(pendingId) {
      settle(pendingId, true);
    },
    reject(pendingId) {
      settle(pendingId, false);
    },
    list() {
      return [...pending.values()];
    },
    subscribe(fn) {
      subs.add(fn);
      return () => {
        subs.delete(fn);
      };
    },
    clearAll() {
      for (const entry of pending.values()) entry.resolve(false);
      pending.clear();
      notify();
    },
  };
}
