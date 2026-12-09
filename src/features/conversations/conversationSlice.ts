import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

// Kiểu cuộc trò chuyện: 0 = cá nhân, 1 = nhóm
export type ConversationType = 0 | 1

// Cấu trúc một cuộc trò chuyện
export interface Conversation {
    id: number
    name: string              // Tên cuộc trò chuyện hoặc tên người dùng
    type: ConversationType    // 0 = cá nhân, 1 = nhóm
    lastMessage: string       // Nội dung tin nhắn cuối cùng
    lastMessageTime: string   // Thời gian tin nhắn cuối cùng
    unreadCount: number       // Số tin nhắn chưa đọc
    online?: boolean          // Trạng thái trực tuyến (chỉ cho chat cá nhân)
    members?: string[]        // Danh sách thành viên (chỉ cho nhóm chat)
}

// Trạng thái phần cuộc trò chuyện
type ConversationState = {
    conversations: Conversation[]
    selectedId: number | null
    loading: boolean
    error: string | null
    selectedConversation: Conversation | null
}

const initialState: ConversationState = {
    conversations: [],
    selectedId: null,
    loading: false,
    error: null,
    selectedConversation: null
}

const conversationSlice = createSlice({
    name: 'conversations',
    initialState,
    reducers: {
        // Thay thế toàn bộ danh sách cuộc trò chuyện
        setConversations: (state, action: PayloadAction<Conversation[]>) => {
            state.conversations = action.payload
            state.loading = false
            state.error = null
        },

        // Chọn một cuộc trò chuyện
        selectConversation: (state, action: PayloadAction<number | null>) => {
            state.selectedId = action.payload

            // Đánh dấu đã đọc khi chọn
            const conversation = state.conversations.find(
                (c) => c.id === action.payload
            )
            state.selectedConversation = conversation ?? null

            if (conversation) {
                conversation.unreadCount = 0
            }
        },

        // Thêm một cuộc trò chuyện mới (tránh thêm trùng tên và loại)
        addConversation: (state, action: PayloadAction<Conversation>) => {
            const exists = state.conversations.some(
                (c) =>
                    c.type === action.payload.type &&
                    c.name.toLowerCase() === action.payload.name.toLowerCase()
            )

            if (!exists) {
                state.conversations.unshift(action.payload)
            }
        },

        clearConversations(state) {
            state.conversations = []
            state.selectedId = null
            state.selectedConversation = null
        },

        // Cập nhật tin nhắn cuối cùng của cuộc trò chuyện
        updateLastMessage: (
            state,
            action: PayloadAction<{
                id: number
                lastMessage: string
                lastMessageTime: string
            }>
        ) => {
            const conversation = state.conversations.find(
                (c) => c.id === action.payload.id
            )

            if (conversation) {
                conversation.lastMessage = action.payload.lastMessage
                conversation.lastMessageTime = action.payload.lastMessageTime
            }
        },

        // Tăng số tin nhắn chưa đọc
        incrementUnread: (state, action: PayloadAction<number>) => {
            const conversation = state.conversations.find(
                (c) => c.id === action.payload
            )

            if (conversation && conversation.id !== state.selectedId) {
                conversation.unreadCount += 1
            }
        },

        // Cập nhật trạng thái tải
        setConversationsLoading: (state, action: PayloadAction<boolean>) => {
            state.loading = action.payload

            if (action.payload) {
                state.error = null
            }
        },

        // Cập nhật lỗi
        setConversationsError: (state, action: PayloadAction<string | null>) => {
            state.error = action.payload
            state.loading = false
        }
    }
})

export const {
    setConversations,
    selectConversation,
    addConversation,
    clearConversations,
    updateLastMessage,
    incrementUnread,
    setConversationsLoading,
    setConversationsError
} = conversationSlice.actions

export default conversationSlice.reducer
