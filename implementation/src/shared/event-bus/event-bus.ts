import { EventEmitter } from 'events';

export interface DomainEvent {
  eventType: string;
  timestamp: Date;
  data: Record<string, any>;
}

class EventBus {
  private emitter: EventEmitter;

  constructor() {
    this.emitter = new EventEmitter();
  }

  publish(event: DomainEvent): void {
    console.log(`[EventBus] Publishing: ${event.eventType}`, event.data);
    this.emitter.emit(event.eventType, event);
  }

  subscribe(eventType: string, handler: (event: DomainEvent) => void): void {
    this.emitter.on(eventType, handler);
  }

  unsubscribe(eventType: string, handler: (event: DomainEvent) => void): void {
    this.emitter.off(eventType, handler);
  }
}

export const eventBus = new EventBus();
