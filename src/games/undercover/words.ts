// Pairs of close-but-different words. [a, b]: one becomes the civilians' word, the other the undercover's.
export type Pair = [string, string];
export type WordLang = 'vi' | 'en';

export const PAIRS: Record<WordLang, Pair[]> = {
  en: [
    ['cat', 'dog'], ['coffee', 'tea'], ['pizza', 'burger'], ['milk', 'yogurt'], ['apple', 'pear'],
    ['beach', 'swimming pool'], ['guitar', 'violin'], ['shirt', 'jacket'], ['bus', 'train'], ['rain', 'snow'],
    ['pen', 'pencil'], ['chair', 'sofa'], ['fork', 'spoon'], ['moon', 'sun'], ['river', 'lake'],
    ['bread', 'cake'], ['soccer', 'basketball'], ['cinema', 'theater'], ['doctor', 'nurse'], ['teacher', 'professor'],
    ['sword', 'knife'], ['honey', 'sugar'], ['lion', 'tiger'], ['bicycle', 'motorbike'], ['hotel', 'hostel'],
    ['ring', 'necklace'], ['tent', 'cabin'], ['orange', 'lemon'], ['mountain', 'hill'], ['soup', 'porridge'],
    ['backpack', 'suitcase'], ['mirror', 'window'], ['shampoo', 'soap'], ['umbrella', 'raincoat'], ['candle', 'lamp'],
    ['piano', 'keyboard'], ['chocolate', 'candy'], ['singer', 'rapper'], ['ice cream', 'frozen yogurt'], ['pirate', 'ninja'],
  ],
  vi: [
    ['phở', 'bún bò'], ['cà phê', 'trà sữa'], ['bánh mì', 'xôi'], ['mèo', 'chó'], ['xe buýt', 'tàu hỏa'],
    ['mưa', 'sương mù'], ['áo sơ mi', 'áo khoác'], ['ghế', 'ghế sofa'], ['đũa', 'thìa'], ['mặt trăng', 'mặt trời'],
    ['sông', 'hồ'], ['bánh chưng', 'bánh tét'], ['trà đá', 'nước chanh'], ['sầu riêng', 'mít'], ['cam', 'quýt'],
    ['kem', 'sữa chua'], ['ô tô', 'xe máy'], ['khách sạn', 'nhà nghỉ'], ['nhẫn', 'vòng cổ'], ['lều', 'nhà gỗ'],
    ['núi', 'đồi'], ['cháo', 'súp'], ['ba lô', 'vali'], ['gương', 'cửa sổ'], ['dầu gội', 'xà phòng'],
    ['ô', 'áo mưa'], ['nến', 'đèn'], ['đàn guitar', 'đàn violin'], ['sô cô la', 'kẹo'], ['ca sĩ', 'rapper'],
    ['bác sĩ', 'y tá'], ['giáo viên', 'giảng viên'], ['hổ', 'sư tử'], ['bóng đá', 'bóng rổ'], ['rạp phim', 'nhà hát'],
    ['mật ong', 'đường'], ['kiếm', 'dao'], ['bút bi', 'bút chì'], ['biển', 'hồ bơi'], ['cơm tấm', 'cơm chiên'],
  ],
};
