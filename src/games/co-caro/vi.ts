export const vi = {
  board: (n: number) => `Bàn cờ ${n} hàng, ${n} cột`,
  yourTurn: 'Đến lượt bạn',
  thinking: 'Máy đang nghĩ…',
  machineMoved: (r: number, c: number) => `Máy đặt hàng ${r}, cột ${c}. Đến lượt bạn.`,
  cell: (r: number, c: number, what: string) => `Hàng ${r}, cột ${c}, ${what}`,
  empty: 'trống',
  mine: 'quân X của bạn',
  theirs: 'quân O của máy',
  lastMove: 'vừa đi',
};
