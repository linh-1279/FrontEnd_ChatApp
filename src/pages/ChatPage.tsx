import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import ChatWindow from '../features/messages/components/ChatWindow'
import ConversationList from '../features/conversations/ConversationList'

import type { ChatMessage } from '../features/messages/messageTypes'
import { getMessagePreview } from '../features/messages/messageFormat'

import { useAppDispatch, useAppSelector } from '../app/hooks'
import {
    addMessage,
    prependMessages,
    setMessages,
    setLoading,
    setError,
    clearMessages
} from '../features/messages/messageSlice'
import {
    setConversations,
    selectConversation,
    addConversation,
    clearConversations,
    updateLastMessage,
    incrementUnread,
    setConversationsLoading,
    setConversationsError
} from '../features/conversations/conversationSlice'
import { logout } from '../auth/authSlice'
import { logoutAccount } from '../services/authService'
import {
    getUserList,
    getChatMessages,
    sendChatMessage,
    subscribeIncomingMessages,
    formatCurrentTime,
    checkUserExist,
    createRoom,
    joinRoom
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

    const currentUserEmail = useAppSelector(
        (state) => state.auth.user?.email
    )

    const loggedIn = useAppSelector(
        (state) => state.auth.loggedIn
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

    // Lưu lời chào mở đầu cần gửi ngay sau khi mở cuộc trò chuyện mới
    const pendingGreetingRef = useRef<{
        name: string
        type: 0 | 1
        mes: string
    } | null>(null)

    // Trạng thái phân trang để xem tin nhắn cũ hơn (page > 1)
    const [page, setPage] = useState(1)
    const [hasMore, setHasMore] = useState(false)
    const [loadingMore, setLoadingMore] = useState(false)

    // Nếu chưa đăng nhập thì chuyển về trang đăng nhập
    useEffect(() => {
        if (!loggedIn || !currentUserName) {
            navigate('/login', { replace: true })
        }
    }, [loggedIn, currentUserName, navigate])

    // Tải danh sách cuộc trò chuyện từ server khi vào trang chat
    useEffect(() => {
        if (!loggedIn || !currentUserName) return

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
    }, [loggedIn, currentUserName, dispatch])

    // Tải lịch sử tin nhắn mỗi khi người dùng chọn cuộc trò chuyện khác
    useEffect(() => {
        if (!loggedIn || !selectedConversationName) {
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
                setPage(1)
                setHasMore(history.length >= 50)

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

                // Nếu vừa kết bạn kèm lời chào thì gửi tin nhắn mở đầu ngay sau khi tải xong lịch sử
                const pending = pendingGreetingRef.current
                if (
                    pending &&
                    pending.name.toLowerCase() ===
                    selectedConversationName.toLowerCase() &&
                    pending.type === selectedConversationType &&
                    currentUserName
                ) {
                    pendingGreetingRef.current = null
                    await sendChatMessage(
                        selectedConversationName,
                        pending.mes,
                        pending.type
                    )

                    const greetingMessage: ChatMessage = {
                        id: Date.now(),
                        name: currentUserName,
                        to: selectedConversationName,
                        mes: pending.mes,
                        createAt: formatCurrentTime(),
                        type: selectedConversationType
                    }

                    dispatch(addMessage(greetingMessage))
                    if (selectedConversationRef.current) {
                        dispatch(
                            updateLastMessage({
                                id: selectedConversationRef.current.id,
                                lastMessage: getMessagePreview(pending.mes),
                                lastMessageTime: greetingMessage.createAt
                            })
                        )
                    }
                }
            } catch (err) {
                if (!cancelled) {
                    pendingGreetingRef.current = null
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
    }, [
        loggedIn,
        currentUserName,
        selectedConversationName,
        selectedConversationType,
        dispatch
    ])

    // Lắng nghe tin nhắn mới do server đẩy về theo thời gian thực
    useEffect(() => {
        if (!loggedIn || !currentUserName) return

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
    }, [loggedIn, currentUserName, dispatch])

    // Xử lý mở trang thông tin tài khoản
    const handleOpenProfile = () => {
        navigate('/profile')
    }

    // Xử lý đăng xuất từ menu tài khoản
    const handleLogout = async () => {
        try {
            await logoutAccount()
        } catch {
            // Vẫn dọn phiên đăng nhập ở client dù server không phản hồi
        } finally {
            localStorage.removeItem('username')
            localStorage.removeItem('RE_LOGIN_CODE')
            dispatch(clearConversations())
            dispatch(clearMessages())
            dispatch(logout())
            navigate('/login', { replace: true })
        }
    }

    // Xử lý chọn cuộc trò chuyện
    const handleSelectConversation = (id: number) => {
        dispatch(selectConversation(id))
    }

    // Xử lý kết bạn với người dùng mới chưa có trong danh sách hội thoại
    const handleAddFriend = async (username: string, greeting?: string) => {
        const existing = conversationsRef.current.find(
            (c) =>
                c.type === 0 &&
                c.name.toLowerCase() === username.toLowerCase()
        )
        if (existing) {
            dispatch(selectConversation(existing.id))
            return
        }

        const userExists = await checkUserExist(username)
        if (!userExists) {
            throw new Error(
                `Tài khoản "${username}" không tồn tại trên hệ thống`
            )
        }

        const newId = Date.now()
        const now = formatCurrentTime()

        if (greeting) {
            pendingGreetingRef.current = {
                name: username,
                type: 0,
                mes: greeting
            }
        }

        dispatch(
            addConversation({
                id: newId,
                name: username,
                type: 0,
                lastMessage: greeting ? getMessagePreview(greeting) : '',
                lastMessageTime: now,
                unreadCount: 0
            })
        )
        dispatch(selectConversation(newId))
    }

    // Xử lý tạo nhóm chat mới với nhiều thành viên
    const handleCreateGroup = async (
        groupName: string,
        members: string[],
        sendInvite: boolean
    ) => {
        await createRoom(groupName)

        const newId = Date.now()
        const now = formatCurrentTime()

        if (sendInvite && members.length > 0) {
            const inviteText = `Mình vừa tạo nhóm "${groupName}", hãy tham gia cùng mọi người nhé!`
            await Promise.allSettled(
                members.map(async (member) => {
                    await sendChatMessage(member, inviteText, 0)
                    const matched = conversationsRef.current.find(
                        (c) =>
                            c.type === 0 &&
                            c.name.toLowerCase() === member.toLowerCase()
                    )
                    if (matched) {
                        dispatch(
                            updateLastMessage({
                                id: matched.id,
                                lastMessage: getMessagePreview(inviteText),
                                lastMessageTime: now
                            })
                        )
                    }
                })
            )
        }

        dispatch(
            addConversation({
                id: newId,
                name: groupName,
                type: 1,
                lastMessage: `Nhóm gồm ${members.length + 1} thành viên`,
                lastMessageTime: now,
                unreadCount: 0,
                members
            })
        )
        dispatch(selectConversation(newId))
    }

    // Xử lý tham gia nhóm đã tồn tại nếu người dùng chọn tham gia
    const handleJoinGroup = async (groupName: string) => {
        await joinRoom(groupName)

        const existing = conversationsRef.current.find(
            (c) =>
                c.type === 1 &&
                c.name.toLowerCase() === groupName.toLowerCase()
        )
        if (existing) {
            dispatch(selectConversation(existing.id))
            return
        }

        const newId = Date.now()
        dispatch(
            addConversation({
                id: newId,
                name: groupName,
                type: 1,
                lastMessage: 'Đã tham gia nhóm',
                lastMessageTime: formatCurrentTime(),
                unreadCount: 0
            })
        )
        dispatch(selectConversation(newId))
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

    // Tải thêm tin nhắn cũ hơn khi người dùng bấm nút ở đầu khung chat
    const handleLoadMoreMessages = async () => {
        if (!selectedConversationName || loadingMore || !hasMore) return

        const nextPage = page + 1
        setLoadingMore(true)
        try {
            const olderHistory = await getChatMessages(
                selectedConversationName,
                selectedConversationType,
                nextPage
            )
            dispatch(prependMessages(olderHistory))
            setPage(nextPage)
            setHasMore(olderHistory.length >= 50)
        } catch {
            // Bỏ qua nếu tải trang cũ thất bại
        } finally {
            setLoadingMore(false)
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
                currentUserName={currentUserName}
                currentUserEmail={currentUserEmail}
                onOpenProfile={handleOpenProfile}
                onLogout={handleLogout}
                onAddFriend={handleAddFriend}
                onCreateGroup={handleCreateGroup}
                onJoinGroup={handleJoinGroup}
            />

            {/* Khu vực chat chính */}
            {selectedConversation ? (
                <ChatWindow
                    messages={messages}
                    currentUserName={currentUserName}
                    conversationName={selectedConversation.name}
                    conversationType={selectedConversation.type}
                    members={selectedConversation.members}
                    onSendMessage={handleSendMessage}
                    loading={messagesLoading}
                    error={messagesError}
                    hasMore={hasMore}
                    loadingMore={loadingMore}
                    onLoadMore={handleLoadMoreMessages}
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