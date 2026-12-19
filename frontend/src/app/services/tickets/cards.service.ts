import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Card, CardInput } from '../../models/card.model';

@Injectable({ providedIn: 'root' })
export class CardsService {
  constructor(private readonly http: HttpClient) {}

  list(kanbanId: number): Promise<Card[]> {
    return firstValueFrom(this.http.get<Card[]>(`/api/kanbans/${kanbanId}/cards`));
  }

  get(kanbanId: number, id: number): Promise<Card> {
    return firstValueFrom(this.http.get<Card>(`/api/kanbans/${kanbanId}/cards/${id}`));
  }

  create(kanbanId: number, input: CardInput): Promise<Card> {
    return firstValueFrom(this.http.post<Card>(`/api/kanbans/${kanbanId}/cards`, input));
  }

  update(kanbanId: number, id: number, input: Partial<CardInput>): Promise<Card> {
    return firstValueFrom(this.http.patch<Card>(`/api/kanbans/${kanbanId}/cards/${id}`, input));
  }

  remove(kanbanId: number, id: number): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`/api/kanbans/${kanbanId}/cards/${id}`));
  }

  // `beforeCardId` : la carte devant laquelle placer le ticket (null = fin de colonne).
  // Omis (changement de statut hors glisser-déposer), le ticket va en fin de colonne.
  move(kanbanId: number, id: number, columnId: number, beforeCardId?: number | null): Promise<Card> {
    const body: { columnId: number; beforeCardId?: number | null } = { columnId };
    if (beforeCardId !== undefined) {
      body.beforeCardId = beforeCardId;
    }
    return firstValueFrom(this.http.patch<Card>(`/api/kanbans/${kanbanId}/cards/${id}/move`, body));
  }

  cancel(kanbanId: number, id: number): Promise<Card> {
    return firstValueFrom(this.http.patch<Card>(`/api/kanbans/${kanbanId}/cards/${id}/cancel`, {}));
  }

  restore(kanbanId: number, id: number): Promise<Card> {
    return firstValueFrom(this.http.patch<Card>(`/api/kanbans/${kanbanId}/cards/${id}/restore`, {}));
  }
}
