const db = require('../db/connection');

// Ordre de référence d'une colonne : `position` puis `id` pour départager d'éventuels
// doublons hérités (positions non renumérotées après une suppression, une assignation...).
function orderedCardIds(columnId, excludedCardId) {
  return db
    .prepare('SELECT id FROM cards WHERE column_id = ? AND id != ? ORDER BY position, id')
    .all(columnId, excludedCardId ?? -1)
    .map((row) => row.id);
}

function renumber(ids) {
  const update = db.prepare('UPDATE cards SET position = ? WHERE id = ?');
  ids.forEach((id, index) => update.run(index, id));
}

// Place la carte dans `columnId` (son column_id doit déjà y pointer) puis renumérote toute
// la colonne en 0..n-1. L'emplacement est donné, par ordre de priorité, par :
//   - `beforeCardId` : la carte devant laquelle s'insérer (null = en fin de colonne). C'est
//     la référence fiable côté tableau, qui ne voit pas toutes les cartes de la colonne
//     (annulées, publiées anciennes, colonnes restreintes) et ne peut donc pas connaître
//     l'index réel ;
//   - `index` : un index dans la colonne (hors carte déplacée) ;
//   - à défaut, la fin de la colonne.
// Renvoie la position finale de la carte.
function placeCardInColumn(cardId, columnId, { beforeCardId, index } = {}) {
  const others = orderedCardIds(columnId, cardId);
  let target = others.length;
  if (beforeCardId !== undefined && beforeCardId !== null) {
    const anchor = others.indexOf(Number(beforeCardId));
    if (anchor !== -1) target = anchor;
  } else if (beforeCardId === undefined && Number.isInteger(index)) {
    target = Math.max(0, Math.min(index, others.length));
  }
  others.splice(target, 0, cardId);
  renumber(others);
  return target;
}

// Referme les trous laissés dans une colonne (ex: après le départ d'une carte).
function compactColumn(columnId) {
  renumber(orderedCardIds(columnId));
}

module.exports = { placeCardInColumn, compactColumn };
