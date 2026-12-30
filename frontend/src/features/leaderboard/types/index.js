/**
 * @typedef {Object} LeaderboardEntry
 * @property {number} rank
 * @property {string} playerId
 * @property {string} displayName
 * @property {number} completedPuzzles
 * @property {number} piecesInCurrent
 * @property {number} currentPuzzlePieces
 * @property {number} percent 0..100
 * @property {boolean} isWinner
 * @property {boolean} finished
 * @property {string} updatedAt
 *
 * @typedef {Object} LeaderboardSnapshot
 * @property {LeaderboardEntry[]} top
 * @property {LeaderboardEntry|null} you
 * @property {number} totalPlayers
 * @property {number} finishedCount
 * @property {{playerId:string,displayName:string,wonAt:string|null}|null} winner
 * @property {number} revision
 * @property {string} generatedAt
 */

export {};
