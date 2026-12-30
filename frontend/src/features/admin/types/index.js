/**
 * @typedef {Object} AdminPuzzle
 * @property {string} id
 * @property {string} title
 * @property {string} imageUrl URL .webp
 * @property {number} width
 * @property {number} height
 * @property {number} sizeBytes
 * @property {number} cols
 * @property {number} rows
 * @property {number} pieceCount
 * @property {number} order
 *
 * @typedef {Object} AdminConfig
 * @property {string} eventName
 * @property {string} eventSubtitle
 * @property {string|null} logoUrl
 * @property {string} promoTitle
 * @property {string} promoText
 * @property {string|null} promoBannerUrl
 * @property {Array<{id:string,label:string,description:string,url:string,clicks:number}>} promoLinks
 * @property {number} targetPuzzles
 * @property {{playerId:string,wonAt:string|null}|null} winner
 * @property {number} gameRevision
 * @property {string} updatedAt
 *
 * @typedef {Object} AdminOverview
 * @property {AdminConfig} config
 * @property {AdminPuzzle[]} puzzles
 * @property {{players:number,progressPlayers:number,activePlayers:number,finishedPlayers:number,totalClicks:number,targetPuzzles:number,winner:Object|null}} stats
 * @property {Object} leaderboard
 */

export {};
