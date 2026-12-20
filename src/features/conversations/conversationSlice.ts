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
    owner?: string            // Tên chủ phòng (chỉ cho nhóm chat)
}

// Trạng thái phần cuộc trò chuyện
type ConversationState = {
    ownerUsername: string | null
    hasLoaded: boolean
    conversations: Conversation[]
    selectedId: number | null
    loading: boolean
    error: string | null
    selectedConversation: Conversation | null
}

const initialState: ConversationState = {
    ownerUsername: null,
    hasLoaded: false,
    conversations: [],
    selectedId: null,
    loading: false,
    error: null,
    selectedConversation: null
}

function deduplicateConversations(list: Conversation[]): Conversation[] {
    const seen = new Set<string>()
    const unique: Conversation[] = []

    for (const item of list) {
        const trimmedName = item.name.trim()
        if (!trimmedName) continue

        const key = `${item.type}:${trimmedName.toLowerCase()}`
        if (seen.has(key)) continue
        seen.add(key)

        unique.push({
            ...item,
            name: trimmedName
        })
    }

    return unique
}

const conversationSlice = createSlice({
    name: 'conversations',
    initialState,
    reducers: {
        // Gắn chủ sở hữu danh sách theo tài khoản đang đăng nhập; nếu đổi tài khoản thì xóa danh sách cũ ngay
        setConversationOwner: (state, action: PayloadAction<string | null>) => {
            const nextOwner = action.payload?.trim() || null
            if (
                state.ownerUsername?.toLowerCase() !== nextOwner?.toLowerCase()
            ) {
                state.conversations = []
                state.selectedId = null
                state.selectedConversation = null
                state.error = null
                state.hasLoaded = false
            }
            state.ownerUsername = nextOwner
        },

        // Thay thế toàn bộ danh sách cuộc trò chuyện (lọc trùng tự động)
        setConversations: (state, action: PayloadAction<Conversation[]>) => {
            const uniqueList = deduplicateConversations(action.payload)
            state.conversations = uniqueList
            state.hasLoaded = true
            state.loading = false
            state.error = null

            if (state.selectedId !== null) {
                const matched = uniqueList.find(
                    (c) => c.id === state.selectedId
                )
                state.selectedConversation = matched ?? null
                if (!matched) {
                    state.selectedId = null
                }
            }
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

        // Thêm một cuộc trò chuyện mới (nếu đã tồn tại thì cập nhật thay vì tạo trùng)
        addConversation: (state, action: PayloadAction<Conversation>) => {
            const trimmedName = action.payload.name.trim()
            if (!trimmedName) return

            const existingIndex = state.conversations.findIndex(
                (c) =>
                    c.type === action.payload.type &&
                    c.name.toLowerCase() === trimmedName.toLowerCase()
            )

            if (existingIndex === -1) {
                state.conversations.unshift({
                    ...action.payload,
                    name: trimmedName
                })
            } else {
                const existing = state.conversations[existingIndex]
                if (action.payload.lastMessage) {
                    existing.lastMessage = action.payload.lastMessage
                }
                if (action.payload.lastMessageTime) {
                    existing.lastMessageTime = action.payload.lastMessageTime
                }
                if (action.payload.members !== undefined) {
                    existing.members = action.payload.members
                }
                if (action.payload.owner) {
                    existing.owner = action.payload.owner
                }
                if (state.selectedId === existing.id) {
                    state.selectedConversation = existing
                }
            }
        },

        // Xóa một cuộc trò chuyện khỏi danh sách (dùng khi rời nhóm)
        removeConversation: (state, action: PayloadAction<number>) => {
            state.conversations = state.conversations.filter(
                (c) => c.id !== action.payload
            )
            if (state.selectedId === action.payload) {
                state.selectedId = null
                state.selectedConversation = null
            }
        },

        clearConversations(state) {
            state.ownerUsername = null
            state.hasLoaded = false
            state.conversations = []
            state.selectedId = null
            state.selectedConversation = null
            state.loading = false
            state.error = null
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

                if (state.selectedConversation?.id === conversation.id) {
                    state.selectedConversation = conversation
                }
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
    setConversationOwner,
    setConversations,
    selectConversation,
    addConversation,
    removeConversation,
    clearConversations,
    updateLastMessage,
    incrementUnread,
    setConversationsLoading,
    setConversationsError
} = conversationSlice.actions

export default conversationSlice.reducer
