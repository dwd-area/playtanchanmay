/**
 * Question sets for "Tôi, Bạn và Người Lạ Ơi" (secret-question mode).
 * One set per round: one topic, one question per identity (A, B, C).
 * Two-team games only use the first two questions.
 * These are starter sets; edit or add your own. Keep the three questions close in topic so that answers overlap.
 */
export interface QSet {
  topic: string;
  /** Questions for identity A, B, C. */
  q: [string, string, string];
}

export const QSETS: QSet[] = [
  { topic: 'Thời đi học', q: ['Điều bạn hối tiếc nhất thời đi học là gì?', 'Điều bạn tự hào nhất thời đi học là gì?', 'Chuyện xấu hổ nhất của bạn thời đi học là gì?'] },
  { topic: 'Chuyến đi', q: ['Thứ bạn luôn mang theo khi đi xa là gì?', 'Điều bạn sợ nhất khi đi xa là gì?', 'Khoảnh khắc tồi tệ nhất trong một chuyến đi bạn từng gặp là gì?'] },
  { topic: 'Nhà', q: ['Món ăn gắn với nhà bạn nhất là gì?', 'Thói quen của bạn mà người trong nhà hay phàn nàn là gì?', 'Điều bạn định làm cho gia đình mà chưa làm là gì?'] },
  { topic: 'Thời gian và tiền', q: ['Nếu có thêm một ngày rảnh trong tuần, bạn sẽ làm gì?', 'Khoản tiền bạn tiếc nhất đã tiêu là gì?', 'Thứ đắt tiền nhất bạn thấy xứng đáng là gì?'] },
  { topic: 'Bạn bè', q: ['Bạn liên lạc đầu tiên với ai khi có tin vui, và vì sao?', 'Bạn liên lạc đầu tiên với ai khi có chuyện buồn, và vì sao?', 'Lời hứa với bạn bè mà bạn chưa giữ là gì?'] },
  { topic: 'Buổi sáng', q: ['Việc đầu tiên bạn làm sau khi thức dậy là gì?', 'Điều khiến bạn khó dậy nhất là gì?', 'Buổi sáng tệ nhất bạn từng có là gì?'] },
  { topic: 'Ăn uống', q: ['Món bạn có thể ăn mỗi ngày mà không chán là gì?', 'Món bạn không bao giờ muốn ăn lại là gì?', 'Bữa ăn khiến bạn nhớ nhất là bữa nào?'] },
  { topic: 'Công việc và học tập', q: ['Điều bạn thấy mình làm tốt nhất khi làm việc hay học tập là gì?', 'Điều khiến bạn kiệt sức nhất khi làm việc hay học tập là gì?', 'Lần bạn suýt bỏ cuộc là khi nào?'] },
];
