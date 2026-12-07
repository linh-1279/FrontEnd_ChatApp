import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'

import ChatWindow from '../features/messages/components/ChatWindow'
import ConversationList from '../components/chat/ConversationList'

import type { ChatMessage } from '../features/messages/messageTypes'
import { getMessagePreview } from '../features/messages/messageFormat'

import { useAppDispatch, useAppSelector } from '../app/hooks'
import {
    addMessage,
    setMessages,
    setLoading,
    setError,
    clearMessages
} from '../features/messages/messageSlice'
import {
    setConversations,
    selectConversation,
    updateLastMessage,
    incrementUnread,
    setConversationsLoading,
    setConversationsError
} from '../features/conversations/conversationSlice'
import {
    getUserList,
    getChatMessages,
    sendChatMessage,
    subscribeIncomingMessages,
    formatCurrentTime
} from '../services/chatService'

import '../features/messages/messages.css'
import '../features/conversations/conversations.css'

function ChatPage() {
    const dispatch = useAppDispatch()
    const navigate = useNavigate()

    // Thông tin tài khoản đang đăng nhập từ Redux
    const currentUserName = useAppSelector(
        (state) => state.auth.user?.username ?? ''
    )

    const isAuthenticated = useAppSelector(
        (state) => state.auth.isAuthenticated
    )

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

    // Lấy tên và loại hội thoại đang chọn để chỉ tải lại lịch sử khi đổi sang người khác
    const selectedConversationName = selectedConversation?.name ?? null
    const selectedConversationType = selectedConversation?.type ?? 0

    // Lưu giá trị mới nhất vào ref để hàm lắng nghe realtime luôn đọc đúng dữ liệu
    const conversationsRef = useRef(conversations)
    conversationsRef.current = conversations

    const selectedConversationRef = useRef(selectedConversation)
    selectedConversationRef.current = selectedConversation

    // Nếu chưa đăng nhập thì chuyển về trang đăng nhập
    useEffect(() => {
        if (!isAuthenticated || !currentUserName) {
            navigate('/login', { replace: true })
        }
    }, [isAuthenticated, currentUserName, navigate])

    // Tải danh sách cuộc trò chuyện từ server khi vào trang chat
    useEffect(() => {
        if (!isAuthenticated || !currentUserName) return

        let cancelled = false

        const loadUserList = async () => {
            dispatch(setConversationsLoading(true))

            try {
                const list = await getUserList()
                if (!cancelled) {
                    dispatch(setConversations(list))
                }
            } catch (err) {
                if (!cancelled) {
                    const message =
                        err instanceof Error
                            ? err.message
                            : 'Không thể tải danh sách cuộc trò chuyện'
                    dispatch(setConversationsError(message))
                }
            }
        }

        loadUserList()

        return () => {
            cancelled = true
        }
    }, [isAuthenticated, currentUserName, dispatch])

    // Tải lịch sử tin nhắn mỗi khi người dùng chọn cuộc trò chuyện khác
    useEffect(() => {
        if (!isAuthenticated || !selectedConversationName) {
            dispatch(clearMessages())
            return
        }

        let cancelled = false

        const loadMessages = async () => {
            dispatch(clearMessages())
            dispatch(setLoading(true))

            try {
                const history = await getChatMessages(
                    selectedConversationName,
                    selectedConversationType,
                    1
                )
                if (cancelled) return

                dispatch(setMessages(history))

                // Cập nhật tin nhắn cuối lên danh sách bên trái nếu đã có lịch sử
                if (history.length > 0 && selectedConversationRef.current) {
                    const last = history[history.length - 1]
                    dispatch(
                        updateLastMessage({
                            id: selectedConversationRef.current.id,
                            lastMessage: getMessagePreview(last.mes),
                            lastMessageTime: last.createAt
                        })
                    )
                }
            } catch (err) {
                if (!cancelled) {
                    const message =
                        err instanceof Error
                            ? err.message
                            : 'Không thể tải lịch sử tin nhắn'
                    dispatch(setError(message))
                }
            }
        }

        loadMessages()

        return () => {
            cancelled = true
        }
    }, [isAuthenticated, selectedConversationName, selectedConversationType, dispatch])

    // Lắng nghe tin nhắn mới do server đẩy về theo thời gian thực
    useEffect(() => {
        if (!isAuthenticated || !currentUserName) return

        const unsubscribe = subscribeIncomingMessages((incomingMessage) => {
            // Bỏ qua nếu là tin do chính mình gửi (đã tự thêm lúc bấm gửi)
            if (incomingMessage.name === currentUserName) return

            // Xác định tên cuộc trò chuyện của tin nhắn vừa đến
            const targetName =
                incomingMessage.type === 1
                    ? incomingMessage.to
                    : incomingMessage.name

            // Nếu đang mở đúng cuộc trò chuyện này thì thêm thẳng vào khung chat
            const currentSelected = selectedConversationRef.current
            if (currentSelected && currentSelected.name === targetName) {
                dispatch(addMessage(incomingMessage))
            }

            // Cập nhật tin nhắn cuối và số chưa đọc ở cột bên trái
            const matchedConversation = conversationsRef.current.find(
                (c) => c.name === targetName
            )

            if (matchedConversation) {
                dispatch(
                    updateLastMessage({
                        id: matchedConversation.id,
                        lastMessage: getMessagePreview(incomingMessage.mes),
                        lastMessageTime: incomingMessage.createAt
                    })
                )

                if (!currentSelected || currentSelected.id !== matchedConversation.id) {
                    dispatch(incrementUnread(matchedConversation.id))
                }
            } else {
                // Nếu là người mới nhắn lần đầu thì tải lại danh sách cuộc trò chuyện
                getUserList()
                    .then((list) => dispatch(setConversations(list)))
                    .catch(() => {
                        // Bỏ qua nếu tải lại danh sách thất bại
                    })
            }
        })

        return () => {
            unsubscribe()
        }
    }, [isAuthenticated, currentUserName, dispatch])

    // Xử lý chọn cuộc trò chuyện
    const handleSelectConversation = (id: number) => {
        dispatch(selectConversation(id))
    }

    // Xử lý khi người dùng gửi tin nhắn
    const handleSendMessage = async (content: string) => {
        if (!selectedConversation || !currentUserName) return

        try {
            await sendChatMessage(
                selectedConversation.name,
                content,
                selectedConversation.type
            )

            const newMessage: ChatMessage = {
                id: Date.now(),
                name: currentUserName,
                to: selectedConversation.name,
                mes: content,
                createAt: formatCurrentTime(),
                type: selectedConversation.type
            }

            dispatch(addMessage(newMessage))
            dispatch(
                updateLastMessage({
                    id: selectedConversation.id,
                    lastMessage: getMessagePreview(content),
                    lastMessageTime: newMessage.createAt
                })
            )
            dispatch(setError(null))
        } catch (err) {
            const message =
                err instanceof Error ? err.message : 'Gửi tin nhắn thất bại'
            dispatch(setError(message))
            throw err
        }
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
                    currentUserName={currentUserName}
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