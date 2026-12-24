/** 对名字时用：不分大小写，空格、符号、表情都不看。各国文字都留着（原版只留英文、数字和汉字，韩文名会变成空的） */
export const loose = (s: string): string => s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
