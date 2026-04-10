type Listener = (payload: unknown) => void;

/**
 * In-process pub/sub for SSE. Single-instance only; use Redis pub/sub for horizontal scale.
 */
class NotificationBus {
  private channels = new Map<string, Set<Listener>>();

  subscribe(userId: string, listener: Listener): () => void {
    let set = this.channels.get(userId);
    if (!set) {
      set = new Set();
      this.channels.set(userId, set);
    }
    set.add(listener);
    return () => {
      set!.delete(listener);
      if (set!.size === 0) this.channels.delete(userId);
    };
  }

  publish(userId: string, payload: unknown) {
    const set = this.channels.get(userId);
    if (!set) return;
    for (const l of set) {
      try {
        l(payload);
      } catch {
        /* ignore */
      }
    }
  }
}

export const notificationBus = new NotificationBus();
