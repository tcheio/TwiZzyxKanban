import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { CdkDragDrop } from '@angular/cdk/drag-drop';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Board } from './board';
import { ColumnsService } from '../../services/board/columns.service';
import { CardsService } from '../../services/tickets/cards.service';
import { UsersService } from '../../services/account/users.service';
import { TagsService } from '../../services/board/tags.service';
import { EpicsService } from '../../services/board/epics.service';
import { Card } from '../../models/card.model';
import { Column } from '../../models/column.model';
import { AuthService } from '../../core/auth.service';

describe('Board', () => {
  let component: Board;
  let columnsService: {
    list: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    rename: ReturnType<typeof vi.fn>;
    remove: ReturnType<typeof vi.fn>;
    reorder: ReturnType<typeof vi.fn>;
  };
  let cardsService: {
    list: ReturnType<typeof vi.fn>;
    move: ReturnType<typeof vi.fn>;
  };
  let usersService: { liteForKanban: ReturnType<typeof vi.fn> };
  let navigate: ReturnType<typeof vi.fn>;
  let currentUser: ReturnType<typeof vi.fn>;
  let kanbanData: { id: number; name: string; code: string; is_moderator: boolean };

  const columns: Column[] = [
    { id: 1, name: 'Idée', position: 0 },
    { id: 2, name: 'Script', position: 1 },
  ];
  const baseCards: Card[] = [
    {
      id: 10,
      title: 'A',
      description: null,
      tag_id: 1,
      epic_id: null,
      cloned_from_id: null,
      assigned_user_id: null,
      priority: 'medium',
      column_id: 1,
      position: 0,
      due_date: null,
    },
    {
      id: 11,
      title: 'B',
      description: null,
      tag_id: null,
      epic_id: null,
      cloned_from_id: null,
      assigned_user_id: null,
      priority: 'medium',
      column_id: 1,
      position: 1,
      due_date: null,
    },
    {
      id: 12,
      title: 'C',
      description: null,
      tag_id: null,
      epic_id: null,
      cloned_from_id: null,
      assigned_user_id: 1,
      priority: 'medium',
      column_id: 2,
      position: 0,
      due_date: null,
    },
  ];
  const users = [
    { id: 1, username: 'alice', avatar_url: 'data:image/jpeg;base64,abc' },
    { id: 2, username: 'bob', avatar_url: null },
    { id: 3, username: 'carol', avatar_url: null },
  ];
  const tags = [
    { id: 1, name: 'Minecraft', color: 'emerald', visible_in_filter: true, archived: false },
    { id: 2, name: 'Aventure', color: 'sky', visible_in_filter: true, archived: false },
  ];
  const epics = [
    { id: 1, name: 'Saison 2', color: 'red', visible_in_filter: true },
    { id: 2, name: 'Bêta', color: 'violet', visible_in_filter: true },
  ];

  beforeEach(() => {
    columnsService = {
      list: vi.fn().mockResolvedValue(columns),
      create: vi.fn().mockResolvedValue({}),
      rename: vi.fn().mockResolvedValue({}),
      remove: vi.fn().mockResolvedValue(undefined),
      reorder: vi.fn().mockResolvedValue([]),
    };
    cardsService = {
      list: vi.fn().mockResolvedValue([...baseCards]),
      move: vi.fn().mockResolvedValue({}),
    };
    usersService = { liteForKanban: vi.fn().mockResolvedValue(users) };
    navigate = vi.fn();
    currentUser = vi.fn().mockReturnValue({ id: 1, username: 'alice', role: 'user' });
    kanbanData = { id: 1, name: 'Kanban Test', code: 'TK-TEST', is_moderator: false };

    TestBed.configureTestingModule({
      imports: [Board],
      providers: [
        { provide: ColumnsService, useValue: columnsService },
        { provide: CardsService, useValue: cardsService },
        { provide: UsersService, useValue: usersService },
        { provide: TagsService, useValue: { list: vi.fn().mockResolvedValue(tags) } },
        { provide: EpicsService, useValue: { list: vi.fn().mockResolvedValue(epics) } },
        { provide: Router, useValue: { navigate } },
        { provide: AuthService, useValue: { currentUser } },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { data: { kanban: kanbanData } } },
        },
      ],
    });
    component = TestBed.createComponent(Board).componentInstance;
  });

  it('reload() regroupe les cartes par colonne, triées par position (1 lane par colonne non imbriquée)', async () => {
    await component.reload();

    const groups = component.groups();
    expect(groups.length).toBe(2);
    expect(groups[0].lanes.length).toBe(1);
    expect(groups[0].lanes[0].cards.map((c) => c.title)).toEqual(['A', 'B']);
    expect(groups[1].lanes[0].cards.map((c) => c.title)).toEqual(['C']);
    expect(component.loading()).toBe(false);
    expect(component.error()).toBeNull();
  });

  it('reload() regroupe 2 colonnes partageant la même group_key dans un seul ColumnGroup (lanes triées par position)', async () => {
    const groupedColumns: Column[] = [
      { id: 1, name: '🗃️Derush', position: 0, group_key: 'g1' },
      { id: 2, name: '🎬Montage', position: 1, group_key: 'g1' },
    ];
    const groupedCards: Card[] = [
      { ...baseCards[0], id: 30, title: 'D1', column_id: 1, position: 0 },
      { ...baseCards[0], id: 31, title: 'M1', column_id: 2, position: 0 },
    ];
    columnsService.list.mockResolvedValue(groupedColumns);
    cardsService.list.mockResolvedValue(groupedCards);

    await component.reload();

    const [group] = component.groups();
    expect(group.lanes.length).toBe(2);
    expect(group.lanes[0].column.name).toBe('🗃️Derush');
    expect(group.lanes[0].cards.map((c) => c.title)).toEqual(['D1']);
    expect(group.lanes[1].column.name).toBe('🎬Montage');
    expect(group.lanes[1].cards.map((c) => c.title)).toEqual(['M1']);
  });

  it("une colonne dont la group_key ne correspond à aucune autre colonne reste seule dans son groupe", async () => {
    const soloColumns: Column[] = [{ id: 1, name: 'Solo', position: 0, group_key: 'orphelin' }];
    columnsService.list.mockResolvedValue(soloColumns);
    cardsService.list.mockResolvedValue([]);

    await component.reload();

    expect(component.groups()[0].lanes.length).toBe(1);
  });

  it('userName() retourne le username ou un tiret', async () => {
    await component.reload();

    expect(component.userName(1)).toBe('alice');
    expect(component.userName(null)).toBe('—');
    expect(component.userName(999)).toBe('—');
  });

  it('tagName() retourne le nom du tag ou null', async () => {
    await component.reload();

    expect(component.tagName(1)).toBe('Minecraft');
    expect(component.tagName(null)).toBeNull();
    expect(component.tagName(999)).toBeNull();
  });

  describe('canChangeStatus()', () => {
    it('refuse un membre simple non assigné à la carte', () => {
      expect(component.canChangeStatus(baseCards[0])).toBe(false);
    });

    it('autorise le responsable principal de la carte', () => {
      expect(component.canChangeStatus(baseCards[2])).toBe(true);
    });

    it('autorise un responsable additionnel de la carte', () => {
      const card = { ...baseCards[0], assignee_ids: [1] };
      expect(component.canChangeStatus(card)).toBe(true);
    });

    it('autorise toujours un modérateur du kanban', () => {
      kanbanData.is_moderator = true;
      expect(component.canChangeStatus(baseCards[0])).toBe(true);
    });
  });

  it('openTicket() navigue vers la page dédiée du ticket', async () => {
    await component.reload();

    component.openTicket(baseCards[0]);

    expect(navigate).toHaveBeenCalledWith(['/kanbans', `TK-TEST-${baseCards[0].id}`]);
  });

  it('goToTag() navigue vers la page du tag sélectionné', () => {
    component.goToTag(1);
    expect(navigate).toHaveBeenCalledWith(['/kanbans', 'TK-TEST', 'tags', 1]);
  });

  it('goToEpic() navigue vers la page de l\'EPIC sélectionnée', () => {
    component.goToEpic(3);
    expect(navigate).toHaveBeenCalledWith(['/kanbans', 'TK-TEST', 'epics', 3]);
  });

  it('drop() réordonne dans la même colonne et appelle move() avec le bon index', async () => {
    await component.reload();
    const containerData = component.groups()[0].lanes[0].cards;
    const container = { data: containerData, id: 'col-1' };
    const event = {
      item: { data: containerData[0] },
      previousContainer: container,
      container,
      previousIndex: 0,
      currentIndex: 1,
    } as unknown as CdkDragDrop<Card[]>;

    await component.drop(event);

    // A déposée après B, en fin de colonne : aucune carte ne la suit.
    expect(cardsService.move).toHaveBeenCalledWith(1, 10, 1, null);
  });

  it('drop() vers le haut désigne la carte devant laquelle le ticket est déposé', async () => {
    await component.reload();
    const containerData = component.groups()[0].lanes[0].cards;
    const container = { data: containerData, id: 'col-1' };
    const event = {
      item: { data: containerData[1] },
      previousContainer: container,
      container,
      previousIndex: 1,
      currentIndex: 0,
    } as unknown as CdkDragDrop<Card[]>;

    await component.drop(event);

    expect(cardsService.move).toHaveBeenCalledWith(1, 11, 1, 10);
    expect(component.groups()[0].lanes[0].cards.map((c) => c.id)).toEqual([11, 10]);
  });

  it("drop() : un rechargement automatique lancé avant le déplacement n'écrase pas le nouvel ordre", async () => {
    await component.reload();
    let resolveStaleList!: (cards: Card[]) => void;
    cardsService.list.mockReturnValueOnce(new Promise<Card[]>((resolve) => (resolveStaleList = resolve)));
    const staleReload = component.reload({ silent: true });

    const containerData = component.groups()[0].lanes[0].cards;
    const container = { data: containerData, id: 'col-1' };
    await component.drop({
      item: { data: containerData[1] },
      previousContainer: container,
      container,
      previousIndex: 1,
      currentIndex: 0,
    } as unknown as CdkDragDrop<Card[]>);

    resolveStaleList(baseCards);
    await staleReload;

    expect(component.groups()[0].lanes[0].cards.map((c) => c.id)).toEqual([11, 10]);
  });

  it("drop() déplace vers une autre colonne et appelle move() avec le columnId cible", async () => {
    await component.reload();
    const groups = component.groups();
    const event = {
      item: { data: groups[0].lanes[0].cards[0] },
      previousContainer: { data: groups[0].lanes[0].cards, id: 'col-1' },
      container: { data: groups[1].lanes[0].cards, id: 'col-2' },
      previousIndex: 0,
      currentIndex: 1,
    } as unknown as CdkDragDrop<Card[]>;

    await component.drop(event);

    expect(cardsService.move).toHaveBeenCalledWith(1, 10, 2, null);
  });

  it('drop() déplace la bonne carte quand une recherche masque des cartes intermédiaires (bug rapporté)', async () => {
    // Colonne réelle : A, B, C — une recherche sur "c" ne rend visible que C, en
    // première (et seule) position visuelle. La glisser ne doit pas déplacer A (la
    // première carte de la liste complète) mais bien C (la carte réellement saisie).
    await component.reload();
    const extraCard: Card = { ...baseCards[0], id: 13, title: 'C', column_id: 1, position: 2 };
    cardsService.list.mockResolvedValue([...baseCards, extraCard]);
    await component.reload();
    const reloadedLane = component.groups()[0].lanes[0];

    component.searchQuery.set('c');
    expect(component.visibleCards(reloadedLane).map((c) => c.id)).toEqual([13]);

    const container = { data: reloadedLane.cards, id: 'col-1' };
    const event = {
      item: { data: extraCard },
      previousContainer: container,
      container,
      previousIndex: 0,
      currentIndex: 0,
    } as unknown as CdkDragDrop<Card[]>;

    await component.drop(event);

    expect(cardsService.move).toHaveBeenCalledWith(1, 13, 1, null);
    expect(cardsService.move).not.toHaveBeenCalledWith(1, 10, expect.anything(), expect.anything());
  });

  it('userInitial() retourne la première lettre du username ou "?"', async () => {
    await component.reload();

    expect(component.userInitial(1)).toBe('A');
    expect(component.userInitial(null)).toBe('?');
    expect(component.userInitial(999)).toBe('?');
  });

  it('userAvatar() retourne la photo de profil ou null', async () => {
    await component.reload();

    expect(component.userAvatar(1)).toBe('data:image/jpeg;base64,abc');
    expect(component.userAvatar(null)).toBeNull();
    expect(component.userAvatar(999)).toBeNull();
  });

  it('cardAssigneeIds() combine responsable principal et additionnels, null si personne', async () => {
    await component.reload();

    expect(component.cardAssigneeIds({ ...baseCards[2], assigned_user_id: 1, assignee_ids: [2, 3] })).toEqual([
      1, 2, 3,
    ]);
    expect(component.cardAssigneeIds({ ...baseCards[2], assigned_user_id: 1 })).toEqual([1]);
    expect(component.cardAssigneeIds({ ...baseCards[0], assigned_user_id: null, assignee_ids: [] })).toBeNull();
  });

  it('assigneeNames() joint les noms résolus', async () => {
    await component.reload();
    expect(component.assigneeNames([1, 2])).toBe('alice, bob');
  });

  it('visibleCards() filtre aussi sur un responsable additionnel', async () => {
    cardsService.list.mockResolvedValue([{ ...baseCards[0], assigned_user_id: 3, assignee_ids: [2] }]);
    await component.reload();
    component.toggleAssigneeFilter(2);

    expect(component.visibleCards(component.groups()[0].lanes[0]).map((c) => c.id)).toEqual([10]);
  });

  it('visibleCards() retourne toutes les cartes sans filtre, puis seulement celles du destinataire choisi', async () => {
    await component.reload();
    const lane = component.groups()[0].lanes[0];

    expect(component.visibleCards(lane).map((c) => c.title)).toEqual(['A', 'B']);

    component.toggleAssigneeFilter(1);
    const assignedLane = component.groups()[1].lanes[0];
    expect(component.visibleCards(lane)).toEqual([]);
    expect(component.visibleCards(assignedLane).map((c) => c.title)).toEqual(['C']);
  });

  it('visibleCards() filtre par titre selon searchQuery, insensible à la casse', async () => {
    await component.reload();
    const lane = component.groups()[0].lanes[0];

    component.searchQuery.set('a');
    expect(component.visibleCards(lane).map((c) => c.title)).toEqual(['A']);

    component.searchQuery.set('');
    expect(component.visibleCards(lane).map((c) => c.title)).toEqual(['A', 'B']);
  });

  it('visibleCards() combine le filtre destinataire et le filtre de recherche', async () => {
    await component.reload();
    const assignedLane = component.groups()[1].lanes[0];

    component.toggleAssigneeFilter(1);
    component.searchQuery.set('c');
    expect(component.visibleCards(assignedLane).map((c) => c.title)).toEqual(['C']);

    component.searchQuery.set('nomatch');
    expect(component.visibleCards(assignedLane)).toEqual([]);
  });

  it('toggleAssigneeFilter() active puis désactive le filtre sur un second clic', () => {
    expect(component.selectedAssigneeId()).toBeNull();

    component.toggleAssigneeFilter(1);
    expect(component.selectedAssigneeId()).toBe(1);

    component.toggleAssigneeFilter(1);
    expect(component.selectedAssigneeId()).toBeNull();
  });

  it('clearAssigneeFilter() réinitialise le filtre', () => {
    component.toggleAssigneeFilter(1);
    component.clearAssigneeFilter();

    expect(component.selectedAssigneeId()).toBeNull();
  });

  it('visibleTagFilters()/visibleEpicFilters() ne retournent que les tags/EPICs visible_in_filter', async () => {
    await component.reload();
    expect(component.visibleTagFilters().map((t) => t.id)).toEqual([1, 2]);
    expect(component.visibleEpicFilters().map((e) => e.id)).toEqual([1, 2]);

    component.tags.set([
      { id: 1, name: 'Minecraft', color: 'emerald', emote_url: null, visible_in_filter: true, archived: false },
      { id: 2, name: 'Aventure', color: 'sky', emote_url: null, visible_in_filter: false, archived: false },
    ]);
    expect(component.visibleTagFilters().map((t) => t.id)).toEqual([1]);
  });

  it('toggleTagFilter()/toggleEpicFilter() activent puis désactivent le filtre sur un second clic', () => {
    expect(component.selectedTagFilterId()).toBeNull();
    component.toggleTagFilter(1);
    expect(component.selectedTagFilterId()).toBe(1);
    component.toggleTagFilter(1);
    expect(component.selectedTagFilterId()).toBeNull();

    expect(component.selectedEpicFilterId()).toBeNull();
    component.toggleEpicFilter(2);
    expect(component.selectedEpicFilterId()).toBe(2);
    component.toggleEpicFilter(2);
    expect(component.selectedEpicFilterId()).toBeNull();
  });

  it('visibleCards() filtre par tag sélectionné', async () => {
    await component.reload();
    const lane = component.groups()[0].lanes[0];

    component.toggleTagFilter(1);
    expect(component.visibleCards(lane).map((c) => c.title)).toEqual(['A']);
  });

  it('visibleCards() filtre sur "Aucun tag" (ni tag principal ni additionnel)', async () => {
    cardsService.list.mockResolvedValue([
      ...baseCards,
      { ...baseCards[0], id: 13, title: 'D', tag_id: null, tag_ids: [2], column_id: 1, position: 2 },
    ]);
    await component.reload();
    const lane = component.groups()[0].lanes[0];

    component.toggleTagFilter(component.noTagFilterId);
    expect(component.visibleCards(lane).map((c) => c.title)).toEqual(['B']);
  });

  it('visibleCards() filtre par EPIC sélectionnée', async () => {
    cardsService.list.mockResolvedValue([
      { ...baseCards[0], id: 20, title: 'E1', epic_id: 1, column_id: 1, position: 0 },
      { ...baseCards[0], id: 21, title: 'E2', epic_id: 2, column_id: 1, position: 1 },
    ]);
    await component.reload();
    const lane = component.groups()[0].lanes[0];

    component.toggleEpicFilter(1);
    expect(component.visibleCards(lane).map((c) => c.title)).toEqual(['E1']);
  });

  it('hasActiveFilters() reflète destinataire, tag et EPIC', () => {
    expect(component.hasActiveFilters()).toBe(false);
    component.toggleTagFilter(1);
    expect(component.hasActiveFilters()).toBe(true);
    component.toggleTagFilter(1);
    component.toggleEpicFilter(2);
    expect(component.hasActiveFilters()).toBe(true);
  });

  it('priorityClass() retourne la classe Tailwind associée à la priorité', () => {
    expect(component.priorityClass('low')).toBe('bg-sky-500 dark:bg-sky-400');
    expect(component.priorityClass('medium')).toBe('bg-orange-500 dark:bg-orange-400');
    expect(component.priorityClass('high')).toBe('bg-red-800 dark:bg-red-600');
  });

  it('priorityLabel() retourne le libellé français associé à la priorité', () => {
    expect(component.priorityLabel('low')).toBe('Faible');
    expect(component.priorityLabel('medium')).toBe('Moyen');
    expect(component.priorityLabel('high')).toBe('Élevé');
  });

  it('tagClass() résout la classe Tailwind depuis la couleur du tag et vide sinon', async () => {
    await component.reload();
    expect(component.tagClass(null)).toBe('');
    expect(component.tagClass(1)).toBe('bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300');
  });

  it('formatDate() convertit AAAA-MM-JJ en JJ-MM-AAAA', () => {
    expect(component.formatDate('2026-07-03')).toBe('03-07-2026');
    expect(component.formatDate('2026-01-15')).toBe('15-01-2026');
  });

  it('isDueSoon() retourne true à 7 jours ou moins et false au-delà', () => {
    const soon = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
    const far = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString();

    expect(component.isDueSoon(soon)).toBe(true);
    expect(component.isDueSoon(far)).toBe(false);
    expect(component.isDueSoon(null)).toBe(false);
  });

  it("dueDateClass() n'affiche plus l'échéance en rouge une fois le ticket publié", () => {
    const overdueDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const unpublished: Card = { ...baseCards[0], due_date: overdueDate, published_at: null };
    const published: Card = { ...baseCards[0], column_id: 3, due_date: overdueDate, published_at: new Date().toISOString() };
    component.columns.set([...columns, { id: 3, name: '✅Publié', position: 2 }]);

    expect(component.dueDateClass(unpublished)).toBe('font-semibold text-danger');
    expect(component.dueDateClass(published)).toBe('text-text-muted');
  });

  it('reload() masque un ticket publié depuis plus de 14 jours', async () => {
    const publishedColumns: Column[] = [...columns, { id: 3, name: '✅Publié', position: 2 }];
    const oldPublishedAt = new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString();
    const recentPublishedAt = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
    const publishedCards: Card[] = [
      { ...baseCards[0], id: 20, title: 'Ancien', column_id: 3, published_at: oldPublishedAt },
      { ...baseCards[0], id: 21, title: 'Récent', column_id: 3, published_at: recentPublishedAt },
    ];
    columnsService.list.mockResolvedValue(publishedColumns);
    cardsService.list.mockResolvedValue([...baseCards, ...publishedCards]);

    await component.reload();

    const publishedGroup = component.groups().find((g) => g.lanes[0].column.id === 3);
    expect(publishedGroup?.lanes[0].cards.map((c) => c.title)).toEqual(['Récent']);
  });

  it("canEnter() empêche un ticket publié d'entrer dans une autre colonne mais autorise le réordonnancement", async () => {
    const publishedColumns: Column[] = [...columns, { id: 3, name: '✅Publié', position: 2 }];
    const publishedCard: Card = { ...baseCards[0], id: 20, title: 'Publié A', column_id: 3, published_at: new Date().toISOString() };
    columnsService.list.mockResolvedValue(publishedColumns);
    cardsService.list.mockResolvedValue([...baseCards, publishedCard]);
    await component.reload();

    const drag = { data: publishedCard } as unknown as Parameters<typeof component.canEnter>[0];
    const otherList = { id: 'col-1' } as unknown as Parameters<typeof component.canEnter>[1];
    const sameList = { id: 'col-3' } as unknown as Parameters<typeof component.canEnter>[1];

    expect(component.canEnter(drag, otherList)).toBe(false);
    expect(component.canEnter(drag, sameList)).toBe(true);
  });

  it('drop() ne déplace pas un ticket publié vers une autre colonne', async () => {
    const publishedColumns: Column[] = [...columns, { id: 3, name: '✅Publié', position: 2 }];
    const publishedCard: Card = { ...baseCards[0], id: 20, title: 'Publié A', column_id: 3, published_at: new Date().toISOString() };
    columnsService.list.mockResolvedValue(publishedColumns);
    cardsService.list.mockResolvedValue([...baseCards, publishedCard]);
    await component.reload();

    const publishedLaneCards = component.groups().find((g) => g.lanes[0].column.id === 3)!.lanes[0].cards;
    const targetCards = component.groups()[0].lanes[0].cards;
    const event = {
      item: { data: publishedCard },
      previousContainer: { data: publishedLaneCards, id: 'col-3' },
      container: { data: targetCards, id: 'col-1' },
      previousIndex: 0,
      currentIndex: 0,
    } as unknown as CdkDragDrop<Card[]>;

    await component.drop(event);

    expect(cardsService.move).not.toHaveBeenCalled();
  });

  it('affiche un toast pendant 6 secondes lors d\'une tentative de déplacement hors de Publié', async () => {
    vi.useFakeTimers();
    const publishedColumns: Column[] = [...columns, { id: 3, name: '✅Publié', position: 2 }];
    const publishedCard: Card = { ...baseCards[0], id: 20, title: 'Publié A', column_id: 3, published_at: new Date().toISOString() };
    columnsService.list.mockResolvedValue(publishedColumns);
    cardsService.list.mockResolvedValue([...baseCards, publishedCard]);
    await component.reload();

    const drag = { data: publishedCard } as unknown as Parameters<typeof component.canEnter>[0];
    const otherList = { id: 'col-1' } as unknown as Parameters<typeof component.canEnter>[1];

    component.onDragStarted();
    component.canEnter(drag, otherList);
    component.onDragEnded();

    expect(component.toastMessage()).toBe('Un ticket publié ne peut plus être déplacé vers une autre colonne.');

    vi.advanceTimersByTime(5999);
    expect(component.toastMessage()).not.toBeNull();

    vi.advanceTimersByTime(1);
    expect(component.toastMessage()).toBeNull();

    vi.useRealTimers();
  });

  it("n'affiche pas de toast quand le déplacement est autorisé", async () => {
    await component.reload();

    const drag = { data: baseCards[0] } as unknown as Parameters<typeof component.canEnter>[0];
    const otherList = { id: 'col-2' } as unknown as Parameters<typeof component.canEnter>[1];

    component.onDragStarted();
    component.canEnter(drag, otherList);
    component.onDragEnded();

    expect(component.toastMessage()).toBeNull();
  });

  describe('colonnes imbriquées (group_key)', () => {
    const groupedColumns: Column[] = [
      { id: 1, name: '🗃️Derush', position: 0, group_key: 'g1' },
      { id: 2, name: '🎬Montage', position: 1, group_key: 'g1' },
    ];
    const groupedCards: Card[] = [
      { ...baseCards[0], id: 30, title: 'D1', column_id: 1, position: 0 },
      { ...baseCards[0], id: 31, title: 'M1', column_id: 2, position: 0 },
    ];

    it('laneContainerId() encode le columnId de chaque colonne imbriquée', async () => {
      columnsService.list.mockResolvedValue(groupedColumns);
      cardsService.list.mockResolvedValue(groupedCards);
      await component.reload();
      const [group] = component.groups();

      expect(component.laneContainerId(group.lanes[0].column)).toBe('col-1');
      expect(component.laneContainerId(group.lanes[1].column)).toBe('col-2');
    });

    it('totalVisibleCount() additionne les cartes visibles des 2 colonnes imbriquées', async () => {
      columnsService.list.mockResolvedValue(groupedColumns);
      cardsService.list.mockResolvedValue(groupedCards);
      await component.reload();
      const [group] = component.groups();

      expect(component.totalVisibleCount(group)).toBe(2);
    });

    it("drop() d'une colonne imbriquée vers l'autre appelle move() avec le columnId cible (sans state)", async () => {
      columnsService.list.mockResolvedValue(groupedColumns);
      cardsService.list.mockResolvedValue(groupedCards);
      await component.reload();
      const [group] = component.groups();
      const laneA = group.lanes[0];
      const laneB = group.lanes[1];

      const event = {
        item: { data: laneA.cards[0] },
        previousContainer: { data: laneA.cards, id: 'col-1' },
        container: { data: laneB.cards, id: 'col-2' },
        previousIndex: 0,
        currentIndex: 0,
      } as unknown as CdkDragDrop<Card[]>;

      await component.drop(event);

      expect(cardsService.move).toHaveBeenCalledWith(1, 30, 2, 31);
    });
  });

  describe('tri', () => {
    const sortCards: Card[] = [
      { ...baseCards[0], id: 100, title: 'Zebra', priority: 'low', due_date: null, tag_id: null, epic_id: null, column_id: 1, position: 0 },
      { ...baseCards[0], id: 101, title: 'Mango', priority: 'high', due_date: '2026-01-10', tag_id: 1, epic_id: 2, column_id: 1, position: 1 },
      { ...baseCards[0], id: 102, title: 'Apple', priority: 'medium', due_date: '2026-01-05', tag_id: 2, epic_id: 1, column_id: 1, position: 2 },
    ];

    it('sans tri actif, garde l\'ordre personnalisé (position)', async () => {
      cardsService.list.mockResolvedValue(sortCards);
      await component.reload();
      const lane = component.groups()[0].lanes[0];

      expect(component.visibleCards(lane).map((c) => c.id)).toEqual([100, 101, 102]);
    });

    it('toggleSortKey() active puis désactive un critère', () => {
      component.toggleSortKey('name');
      expect(component.activeSortKeys().has('name')).toBe(true);
      component.toggleSortKey('name');
      expect(component.activeSortKeys().has('name')).toBe(false);
    });

    it('trie par nom (alphabétique)', async () => {
      cardsService.list.mockResolvedValue(sortCards);
      await component.reload();
      component.toggleSortKey('name');

      expect(component.visibleCards(component.groups()[0].lanes[0]).map((c) => c.title)).toEqual(['Apple', 'Mango', 'Zebra']);
    });

    it('trie par priorité (haute → basse)', async () => {
      cardsService.list.mockResolvedValue(sortCards);
      await component.reload();
      component.toggleSortKey('priority');

      expect(component.visibleCards(component.groups()[0].lanes[0]).map((c) => c.title)).toEqual(['Mango', 'Apple', 'Zebra']);
    });

    it("trie par échéance, les tickets sans date restant en ordre personnalisé en dessous", async () => {
      cardsService.list.mockResolvedValue(sortCards);
      await component.reload();
      component.toggleSortKey('due_date');

      // Apple (05/01) avant Mango (10/01) ; Zebra (pas de date) reste en dernier.
      expect(component.visibleCards(component.groups()[0].lanes[0]).map((c) => c.title)).toEqual(['Apple', 'Mango', 'Zebra']);
    });

    it('combine plusieurs critères actifs : le second départage les égalités du premier', async () => {
      const compoundCards: Card[] = [
        { ...baseCards[0], id: 200, title: 'Q1', priority: 'high', due_date: '2026-02-01', column_id: 1, position: 0 },
        { ...baseCards[0], id: 201, title: 'Q2', priority: 'high', due_date: '2026-01-01', column_id: 1, position: 1 },
        { ...baseCards[0], id: 202, title: 'Q3', priority: 'low', due_date: '2026-01-01', column_id: 1, position: 2 },
      ];
      cardsService.list.mockResolvedValue(compoundCards);
      await component.reload();
      component.toggleSortKey('priority');
      component.toggleSortKey('due_date');

      // Priorité d'abord (high avant low) ; à priorité égale, échéance la plus proche d'abord.
      expect(component.visibleCards(component.groups()[0].lanes[0]).map((c) => c.title)).toEqual(['Q2', 'Q1', 'Q3']);
    });
  });
});
