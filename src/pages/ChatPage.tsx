import { useEffect } from 'react'

import ChatWindow from '../features/messages/components/ChatWindow'
import ConversationList from '../components/chat/ConversationList'

import { mockPeopleMessages, mockRoomMessages } from '../features/messages/mockMessages'
import { mockConversations } from '../features/conversations/mockConversations'
import type { ChatMessage } from '../features/messages/messageTypes'

import { useAppDispatch, useAppSelector } from '../app/hooks'
import {
    addMessage,
    setMessages,
    clearMessages
} from '../features/messages/messageSlice'
import {
    setConversations,
    selectConversation
} from '../features/conversations/conversationSlice'

import '../features/messages/messages.css'
import '../features/conversations/conversations.css'

function ChatPage() {
    const dispatch = useAppDispatch()

    // Dữ liệu tin nhắn
    const messages = useAppSelector(
        (state) => state.messages.messages
    )

    const messagesLoading = useAppSelector(
        (state) => state.messages.loading
    )

    const messagesError = useAppSelector(
        (state) => state.messages.error
    )

    // Dữ liệu cuộc trò chuyện
    const conversations = useAppSelector(
        (state) => state.conversations.conversations
    )

    const selectedId = useAppSelector(
        (state) => state.conversations.selectedId
    )

    const conversationsLoading = useAppSelector(
        (state) => state.conversations.loading
    )

    const conversationsError = useAppSelector(
        (state) => state.conversations.error
    )

    // Tìm cuộc trò chuyện đang được chọn
    const selectedConversation = conversations.find(
        (c) => c.id === selectedId
    )

    // Nạp dữ liệu mẫu ban đầu
    useEffect(() => {
        dispatch(setConversations(mockConversations))
    }, [dispatch])

    // Khi chọn cuộc trò chuyện → nạp tin nhắn tương ứng
    useEffect(() => {
        if (selectedConversation) {
            // Dùng mock data: chat cá nhân "Ti" → mockPeopleMessages, nhóm "ABC" → mockRoomMessages
            if (selectedConversation.name === 'Ti') {
                dispatch(setMessages(mockPeopleMessages))
            } else if (selectedConversation.name === 'ABC') {
                dispatch(setMessages(mockRoomMessages))
            } else {
                dispatch(clearMessages())
            }
        }
    }, [selectedId, selectedConversation, dispatch])

    // Xử lý chọn cuộc trò chuyện
    const handleSelectConversation = (id: number) => {
        dispatch(selectConversation(id))
    }

    // Xử lý khi gửi tin nhắn
    const handleSendMessage = (content: string) => {
        if (!selectedConversation) return

        const now = new Date()

        const pad = (value: number) =>
            String(value).padStart(2, '0')

        const newMessage: ChatMessage = {
            id: Date.now(),
            name: 'long',
            to: selectedConversation.name.toLowerCase(),
            mes: content,
            createAt:
                `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ` +
                `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`,
            type: selectedConversation.type
        }

        dispatch(addMessage(newMessage))
    }

    return (
        <main className="chat-layout">
            {/* Sidebar: danh sách cuộc trò chuyện */}
            <ConversationList
                conversations={conversations}
                selectedId={selectedId}
                onSelectConversation={handleSelectConversation}
                loading={conversationsLoading}
                error={conversationsError}
            />

            {/* Khu vực chat chính */}
            {selectedConversation ? (
                <ChatWindow
                    messages={messages}
                    currentUserName="long"
                    conversationName={selectedConversation.name}
                    onSendMessage={handleSendMessage}
                    loading={messagesLoading}
                    error={messagesError}
                />
            ) : (
                <section className="chat-layout__empty">
                    <div className="chat-layout__empty-content">
                        <div className="chat-layout__empty-icon">💬</div>
                        <h2>Chào mừng bạn đến với Chat App</h2>
                        <p>Chọn một cuộc trò chuyện để bắt đầu nhắn tin</p>
                    </div>
                </section>
            )}
        </main>
    )
}

export default ChatPage
