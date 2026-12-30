export const vi = {
  board: 'Bàn cờ 15 hàng, 15 cột',
  yourTurn: 'Đến lượt bạn',
  thinking: 'Máy đang nghĩ…',
  aiming: (r: number, c: number) => `Ngắm hàng ${r}, cột ${c}`,
  aimHint: (r: number, c: number) => `Đang ngắm hàng ${r}, cột ${c}. Chạm lại để đặt.`,
  place: 'Đặt quân',
  machineMoved: (r: number, c: number) => `Máy đặt hàng ${r}, cột ${c}. Đến lượt bạn.`,
  cell: (r: number, c: number, what: string) => `Hàng ${r}, cột ${c}, ${what}`,
  empty: 'trống',
  mine: 'quân X của bạn',
  theirs: 'quân O của máy',
  lastMove: 'vừa đi',
};
