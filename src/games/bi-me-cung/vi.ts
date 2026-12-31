export const vi = {
  chooseTitle: 'Bạn muốn điều khiển bi thế nào?',
  chooseTilt: 'Nghiêng máy',
  chooseDrag: 'Kéo ngón tay',
  recenter: 'Đặt lại cân bằng',
  useTilt: 'Dùng nghiêng máy',
  useDrag: 'Dùng kéo ngón tay',
  denied: 'Máy chưa cho phép dùng cảm biến. Hãy kéo ngón tay để lăn bi.',
  silent: 'Không đọc được cảm biến nghiêng. Hãy kéo ngón tay để lăn bi.',
  fell: 'Bi rơi xuống hố, trở về điểm xuất phát',
  board: (size: number, holes: number): string => `Mê cung ${size}×${size}, ${holes} hố`,
};
