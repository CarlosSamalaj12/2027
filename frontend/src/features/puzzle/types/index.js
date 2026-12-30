/**
 * Contratos del rompecabezas.
 *
 * @typedef {Object} Puzzle
 * @property {string} id
 * @property {string} title
 * @property {string} imageUrl URL .webp servida con caché inmutable
 * @property {number} width
 * @property {number} height
 * @property {number} cols
 * @property {number} rows
 * @property {number} pieceCount
 * @property {number} order
 *
 * @typedef {Object} Piece
 * @property {number} index
 * @property {number} row
 * @property {number} col
 * @property {number} leftPct
 * @property {number} topPct
 * @property {number} widthPct
 * @property {number} heightPct
 * @property {string} backgroundSize
 * @property {string} backgroundPosition
 *
 * @typedef {Object} SnapResult
 * @property {boolean} ok
 * @property {string|null} reason
 * @property {number} pieceIndex
 * @property {number} requestedPuzzleIndex
 * @property {{puzzleIndex:number,placedPieces:number[],updatedAt:string}|null} progress
 * @property {boolean} puzzleCompleted
 * @property {boolean} gameCompleted
 * @property {boolean} newWinner
 * @property {{playerId:string,displayName:string,wonAt:string|null}|null} winner
 */

export {};
