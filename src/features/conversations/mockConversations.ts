import type { Conversation } from './conversationSlice'

// Dữ liệu mẫu danh sách cuộc trò chuyện
export const mockConversations: Conversation[] = [
    {
        id: 1,
        name: 'Ti',
        type: 0,
        lastMessage: 'không ổn bạn ơi',
        lastMessageTime: '09:34',
        unreadCount: 2,
        online: true
    },
    {
        id: 2,
        name: 'Minh Anh',
        type: 0,
        lastMessage: 'Ok mai gặp nhé!',
        lastMessageTime: '08:15',
        unreadCount: 0,
        online: true
    },
    {
        id: 3,
        name: 'ABC',
        type: 1,
        lastMessage: 'giỏi thế bro',
        lastMessageTime: 'Hôm qua',
        unreadCount: 5,
        online: false
    },
    {
        id: 4,
        name: 'Hùng',
        type: 0,
        lastMessage: 'Gửi mình file bài tập với',
        lastMessageTime: 'Hôm qua',
        unreadCount: 0,
        online: false
    },
    {
        id: 5,
        name: 'Nhóm Đồ Án',
        type: 1,
        lastMessage: 'Long: Mình đã push code lên rồi',
        lastMessageTime: 'T5',
        unreadCount: 0,
        online: false
    },
    {
        id: 6,
        name: 'Phương',
        type: 0,
        lastMessage: 'Cảm ơn bạn nhiều 😊',
        lastMessageTime: 'T4',
        unreadCount: 0,
        online: false
    },
    {
        id: 7,
        name: 'Lớp CNTT K20',
        type: 1,
        lastMessage: 'Thầy: Nộp bài trước thứ 6',
        lastMessageTime: 'T3',
        unreadCount: 12,
        online: false
    },
    {
        id: 8,
        name: 'Lan',
        type: 0,
        lastMessage: 'Tối nay rảnh không?',
        lastMessageTime: 'T2',
        unreadCount: 1,
        online: true
    }
]
