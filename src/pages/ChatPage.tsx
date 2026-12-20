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
    removeConversation,
    clearConversations,
    updateLastMessage,
    incrementUnread,
    type Conversation,
    type ConversationType
} from '../features/conversations/conversationSlice'
import {
    getConversationKey,
    leaveSharedGroup,
    loadAccountMeta,
    mergeServerWithAccountStorage,
    mergeSharedGroupMembers,
    registerSharedGroup,
    saveAccountMeta,
    subscribeGroupSync,
    syncAccountConversations,
    upsertLocalOnlyConversation
} from '../features/conversations/conversationStorage'
import { logout } from '../auth/authSlice'
import { logoutAccount } from '../services/authService'
import {
    getUserList,
    getRoomChatHistory,
    getChatMessages,
    sendChatMessage,
    subscribeIncomingMessages,
    formatCurrentTime,
    checkUserExist,
    createRoom,
    joinRoom,
    outRoom,
    getStableConversationId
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

    // Dữ liệu cuộc trò chuyện
    const ownerUsername = useAppSelector(
        (state) => state.conversations.ownerUsername
    )

    const hasLoadedConversations = useAppSelector(
        (state) => state.conversations.hasLoaded
    )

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

    const ownerUsernameRef = useRef(ownerUsername)
    const hasLoadedRef = useRef(hasLoadedConversations)

    useEffect(() => {
        ownerUsernameRef.current = ownerUsername
        hasLoadedRef.current = hasLoadedConversations
    }, [ownerUsername, hasLoadedConversations])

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

    // Dự phòng: chỉ tải GET_USER_LIST khi chưa được nạp ở bước đăng nhập / khôi phục phiên
    useEffect(() => {
        if (!loggedIn || !currentUserName) return

        const sameOwner =
            ownerUsernameRef.current?.toLowerCase() ===
            currentUserName.trim().toLowerCase()
        if (sameOwner && hasLoadedRef.current) {
            return
        }

        let cancelled = false

        syncAccountConversations(dispatch, currentUserName, () => !cancelled)

        return () => {
            cancelled = true
        }
    }, [loggedIn, currentUserName, dispatch])

    // Lưu metadata tin nhắn cuối / chưa đọc / thành viên riêng cho đúng tài khoản đang đăng nhập
    useEffect(() => {
        if (
            !loggedIn ||
            !currentUserName ||
            ownerUsername?.toLowerCase() !== currentUserName.trim().toLowerCase()
        ) {
            return
        }

        const existingMeta = loadAccountMeta(currentUserName)
        let changed = false

        for (const item of conversations) {
            const key = getConversationKey(item.type, item.name)
            const prev = existingMeta[key]
            const nextLastMes = item.lastMessage || prev?.lastMessage || ''
            const nextTime =
                item.lastMessageTime || prev?.lastMessageTime || ''
            const nextUnread = item.unreadCount
            const nextMembers = item.members ?? prev?.members
            const nextOwner = item.owner ?? prev?.owner

            if (
                !prev ||
                prev.lastMessage !== nextLastMes ||
                prev.lastMessageTime !== nextTime ||
                prev.unreadCount !== nextUnread ||
                prev.owner !== nextOwner ||
                JSON.stringify(prev.members ?? []) !==
                    JSON.stringify(nextMembers ?? [])
            ) {
                existingMeta[key] = {
                    lastMessage: nextLastMes,
                    lastMessageTime: nextTime,
                    unreadCount: nextUnread,
                    members: nextMembers,
                    owner: nextOwner
                }
                changed = true
            }
        }

        if (changed) {
            saveAccountMeta(currentUserName, existingMeta)
        }
    }, [loggedIn, currentUserName, ownerUsername, conversations])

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
                let history: ChatMessage[]

                if (selectedConversationType === 1) {
                    const roomData = await getRoomChatHistory(
                        selectedConversationName,
                        1
                    )
                    if (cancelled) return

                    history = roomData.messages
                    if (roomData.members.length > 0 || roomData.owner) {
                        const synced = mergeSharedGroupMembers(
                            selectedConversationName,
                            roomData.members,
                            currentUserName,
                            {
                                owner: roomData.owner,
                                authoritative: true
                            }
                        )
                        if (
                            selectedConversationRef.current &&
                            selectedConversationRef.current.type === 1 &&
                            selectedConversationRef.current.name.toLowerCase() ===
                                selectedConversationName.trim().toLowerCase()
                        ) {
                            dispatch(
                                addConversation({
                                    ...selectedConversationRef.current,
                                    members: synced.otherMembers,
                                    owner: synced.owner
                                })
                            )
                        }
                    }
                } else {
                    history = await getChatMessages(
                        selectedConversationName,
                        selectedConversationType,
                        1
                    )
                    if (cancelled) return
                }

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
            if (
                incomingMessage.name.toLowerCase() ===
                currentUserName.trim().toLowerCase()
            ) {
                return
            }

            // Xác định tên cuộc trò chuyện của tin nhắn vừa đến
            const targetName =
                incomingMessage.type === 1
                    ? incomingMessage.to
                    : incomingMessage.name

            // Nếu đang mở đúng cuộc trò chuyện này thì thêm thẳng vào khung chat
            const currentSelected = selectedConversationRef.current
            const isCurrentlyOpen =
                Boolean(currentSelected) &&
                currentSelected?.type === incomingMessage.type &&
                currentSelected?.name.toLowerCase() ===
                    targetName.trim().toLowerCase()

            if (isCurrentlyOpen) {
                dispatch(addMessage(incomingMessage))
            }

            // Cập nhật tin nhắn cuối và số chưa đọc ở cột bên trái
            const matchedConversation = conversationsRef.current.find(
                (c) =>
                    c.type === incomingMessage.type &&
                    c.name.toLowerCase() === targetName.trim().toLowerCase()
            )

            const preview = getMessagePreview(incomingMessage.mes)

            if (matchedConversation) {
                dispatch(
                    updateLastMessage({
                        id: matchedConversation.id,
                        lastMessage: preview,
                        lastMessageTime: incomingMessage.createAt
                    })
                )

                if (!isCurrentlyOpen) {
                    dispatch(incrementUnread(matchedConversation.id))
                }
            } else {
                // Nếu là người mới nhắn tới thì thêm ngay vào danh sách của tài khoản hiện tại và đồng bộ GET_USER_LIST
                const msgType: ConversationType =
                    incomingMessage.type === 1 ? 1 : 0
                const newConv: Conversation = {
                    id: getStableConversationId(msgType, targetName),
                    name: targetName.trim(),
                    type: msgType,
                    lastMessage: preview,
                    lastMessageTime: incomingMessage.createAt,
                    unreadCount: isCurrentlyOpen ? 0 : 1
                }

                upsertLocalOnlyConversation(currentUserName, newConv)
                dispatch(addConversation(newConv))

                getUserList(currentUserName)
                    .then((serverList) => {
                        const merged = mergeServerWithAccountStorage(
                            serverList,
                            currentUserName
                        )
                        dispatch(setConversations(merged))
                    })
                    .catch(() => {
                        // Đã thêm cuộc trò chuyện mới cục bộ nên không ảnh hưởng hiển thị
                    })
            }
        })

        return () => {
            unsubscribe()
        }
    }, [loggedIn, currentUserName, dispatch])

    // Đồng bộ tức thì khi một tab khác tạo hoặc cập nhật nhóm chat có mặt tài khoản hiện tại
    useEffect(() => {
        if (!loggedIn || !currentUserName) return

        return subscribeGroupSync(dispatch, currentUserName)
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
    const handleAddFriend = async (username: string) => {
        const trimmedTarget = username.trim()
        const existing = conversationsRef.current.find(
            (c) =>
                c.type === 0 &&
                c.name.toLowerCase() === trimmedTarget.toLowerCase()
        )
        if (existing) {
            dispatch(selectConversation(existing.id))
            return
        }

        const userExists = await checkUserExist(trimmedTarget)
        if (!userExists) {
            throw new Error(
                `Tài khoản "${trimmedTarget}" không tồn tại trên hệ thống`
            )
        }

        const newId = getStableConversationId(0, trimmedTarget)
        const now = formatCurrentTime()

        const newConv: Conversation = {
            id: newId,
            name: trimmedTarget,
            type: 0,
            lastMessage: '',
            lastMessageTime: now,
            unreadCount: 0
        }

        upsertLocalOnlyConversation(currentUserName, newConv)
        dispatch(addConversation(newConv))
        dispatch(selectConversation(newId))
    }

    // Xử lý tạo nhóm chat mới với nhiều thành viên
    const handleCreateGroup = async (
        groupName: string,
        members: string[]
    ) => {
        const trimmedGroup = groupName.trim()
        const normalizedSelf = currentUserName.trim().toLowerCase()

        const uniqueMembers: string[] = []
        const seen = new Set<string>()
        for (const member of members) {
            const trimmedMember = member.trim()
            const normalized = trimmedMember.toLowerCase()
            if (
                !trimmedMember ||
                normalized === normalizedSelf ||
                seen.has(normalized)
            ) {
                continue
            }
            seen.add(normalized)
            uniqueMembers.push(trimmedMember)
        }

        if (uniqueMembers.length === 0) {
            throw new Error('Vui lòng thêm ít nhất 1 thành viên khác để tạo nhóm')
        }

        // Kiểm tra tuần tự từng thành viên vì socket chỉ giữ 1 pending request cho CHECK_USER_EXIST
        for (const member of uniqueMembers) {
            const exists = await checkUserExist(member)
            if (!exists) {
                throw new Error(
                    `Tài khoản "${member}" không tồn tại trên hệ thống`
                )
            }
        }

        await createRoom(trimmedGroup)

        const now = formatCurrentTime()
        const newConv = registerSharedGroup(
            trimmedGroup,
            uniqueMembers,
            currentUserName,
            now
        )

        upsertLocalOnlyConversation(currentUserName, newConv)
        dispatch(addConversation(newConv))
        dispatch(selectConversation(newConv.id))
    }

    // Xử lý tham gia nhóm đã tồn tại nếu người dùng chọn tham gia
    const handleJoinGroup = async (groupName: string) => {
        const trimmedGroup = groupName.trim()
        const roomInfo = await joinRoom(trimmedGroup)

        const synced = mergeSharedGroupMembers(
            trimmedGroup,
            roomInfo.members.length > 0 ? roomInfo.members : [currentUserName],
            currentUserName,
            {
                owner: roomInfo.owner,
                authoritative: roomInfo.members.length > 0
            }
        )

        const existing = conversationsRef.current.find(
            (c) =>
                c.type === 1 &&
                c.name.toLowerCase() === trimmedGroup.toLowerCase()
        )
        if (existing) {
            dispatch(
                addConversation({
                    ...existing,
                    members: synced.otherMembers,
                    owner: synced.owner
                })
            )
            dispatch(selectConversation(existing.id))
            return
        }

        const newId = getStableConversationId(1, trimmedGroup)
        const newConv: Conversation = {
            id: newId,
            name: trimmedGroup,
            type: 1,
            lastMessage: 'Đã tham gia nhóm',
            lastMessageTime: formatCurrentTime(),
            unreadCount: 0,
            members: synced.otherMembers,
            owner: synced.owner
        }

        upsertLocalOnlyConversation(currentUserName, newConv)
        dispatch(addConversation(newConv))
        dispatch(selectConversation(newId))
    }

    // Xử lý rời nhóm chat qua OUT_ROOM (chủ phòng không thể rời nhóm)
    const handleLeaveGroup = async () => {
        if (!selectedConversation || selectedConversation.type !== 1) return

        const groupId = selectedConversation.id
        const groupName = selectedConversation.name
        const owner = selectedConversation.owner?.trim().toLowerCase()
        if (owner && owner === currentUserName.trim().toLowerCase()) {
            throw new Error('Chủ phòng không thể rời nhóm')
        }

        await outRoom(groupName)
        leaveSharedGroup(groupName, currentUserName)
        dispatch(removeConversation(groupId))
        dispatch(clearMessages())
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
            {/* Sidebar: danh sách cuộc trò chuyện riêng cho từng tài khoản */}
            <ConversationList
                key={currentUserName}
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
                    roomOwner={selectedConversation.owner}
                    onLeaveGroup={
                        selectedConversation.type === 1
                            ? handleLeaveGroup
                            : undefined
                    }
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
