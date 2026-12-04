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
}

// Trạng thái phần cuộc trò chuyện
type ConversationState = {
    conversations: Conversation[]
    selectedId: number | null
    loading: boolean
    error: string | null
}

const initialState: ConversationState = {
    conversations: [],
    selectedId: null,
    loading: false,
    error: null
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
        selectConversation: (state, action: PayloadAction<number>) => {
            state.selectedId = action.payload

            // Đánh dấu đã đọc khi chọn
            const conversation = state.conversations.find(
                (c) => c.id === action.payload
            )

            if (conversation) {
                conversation.unreadCount = 0
            }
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
    updateLastMessage,
    incrementUnread,
    setConversationsLoading,
    setConversationsError
} = conversationSlice.actions

export default conversationSlice.reducer
    */

export type Conversation = {
    name: string
    type: 0 | 1
    actionTime?: string
}

type ConversationState = {
    conversations: Conversation[]
    selectedConversation: Conversation | null
}

const initialState: ConversationState = {
    conversations: [],
    selectedConversation: null
}

const conversationSlice = createSlice({
    name: 'conversations',
    initialState,
    reducers: {
        setConversations(state, action: PayloadAction<Conversation[]>) {
            state.conversations = action.payload
        },
        selectConversations(state, action: PayloadAction<Conversation>) {
            state.selectedConversation = action.payload
        },
        addConversations(state, action: PayloadAction<Conversation>) {
            state.conversations.unshift(action.payload)
        },
        removeConversations(state, action: PayloadAction<string>) {
            state.conversations = state.conversations.filter(
                conversation => conversation.name !== action.payload)
            if (state.selectedConversation?.name === action.payload) {
                state.selectedConversation = null
            }
        },
        clearConversations(state) {
            state.conversations = []
            state.selectedConversation = null
        }
    }
})

export const {
    setConversations, selectConversations,
    addConversations, removeConversations,
    clearConversations } = conversationSlice.actions

export default conversationSlice.reducer
