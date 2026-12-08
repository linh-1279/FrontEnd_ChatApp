import { useEffect, useState } from 'react'
import type { FormEvent, KeyboardEvent, MouseEvent } from 'react'

import type { Conversation } from '../conversationSlice'
import '../conversations.css'

type ModalTab = 'friend' | 'group'

type NewConversationModalProps = {
    currentUserName: string
    conversations: Conversation[]
    onClose: () => void
    onSelectConversation: (id: number) => void
    onAddFriend?: (username: string, greeting?: string) => Promise<void>
    onCreateGroup?: (
        groupName: string,
        members: string[],
        sendInvite: boolean
    ) => Promise<void>
    onJoinGroup?: (groupName: string) => Promise<void>
}

const QUICK_GREETINGS = [
    'Xin chào! Kết bạn với mình nhé 👋',
    'Chào bạn, mình nhắn tin trao đổi chút nhé!',
    'Kết bạn nhé!'
]

function isRoomExistError(message: string): boolean {
    const lower = message.toLowerCase()
    return lower.includes('exist') || lower.includes('tồn tại')
}

function NewConversationModal({
    currentUserName,
    conversations,
    onClose,
    onSelectConversation,
    onAddFriend,
    onCreateGroup,
    onJoinGroup
}: NewConversationModalProps) {
    const [activeTab, setActiveTab] = useState<ModalTab>('friend')
    const [submitting, setSubmitting] = useState(false)
    const [error, setError] = useState<string | null>(null)

    // State cho tab Kết bạn
    const [friendUsername, setFriendUsername] = useState('')
    const [greeting, setGreeting] = useState('')

    // State cho tab Tạo nhóm chat
    const [groupName, setGroupName] = useState('')
    const [memberInput, setMemberInput] = useState('')
    const [memberError, setMemberError] = useState<string | null>(null)
    const [selectedMembers, setSelectedMembers] = useState<string[]>([])
    const [sendInvite, setSendInvite] = useState(true)
    const [canJoinExistingRoom, setCanJoinExistingRoom] = useState(false)

    const normalizedSelf = currentUserName.trim().toLowerCase()

    // Danh sách bạn bè đã có trong hội thoại cá nhân để chọn nhanh khi tạo nhóm
    const availableContacts = conversations.filter((c) => c.type === 0)

    // Kiểm tra xem người dùng đang nhập đã có cuộc trò chuyện cá nhân chưa
    const trimmedFriend = friendUsername.trim()
    const existingFriendConv = trimmedFriend
        ? conversations.find(
              (c) =>
                  c.type === 0 &&
                  c.name.toLowerCase() === trimmedFriend.toLowerCase()
          )
        : undefined

    // Kiểm tra xem tên nhóm đang nhập đã có trong danh sách chưa
    const trimmedGroup = groupName.trim()
    const existingGroupConv = trimmedGroup
        ? conversations.find(
              (c) =>
                  c.type === 1 &&
                  c.name.toLowerCase() === trimmedGroup.toLowerCase()
          )
        : undefined

    // Nhấn phím Esc để đóng popup khi không đang gửi yêu cầu
    useEffect(() => {
        const handleKeyDown = (event: globalThis.KeyboardEvent) => {
            if (event.key === 'Escape' && !submitting) {
                onClose()
            }
        }

        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [submitting, onClose])

    const handleSwitchTab = (tab: ModalTab) => {
        if (submitting) return
        setActiveTab(tab)
        setError(null)
        setMemberError(null)
        setCanJoinExistingRoom(false)
    }

    const handleBackdropClick = (event: MouseEvent<HTMLDivElement>) => {
        if (event.target === event.currentTarget && !submitting) {
            onClose()
        }
    }

    const handleOpenExisting = (id: number) => {
        onSelectConversation(id)
        onClose()
    }

    // Thêm thành viên từ ô nhập tay vào danh sách thành viên nhóm
    const handleAddMemberByInput = () => {
        const username = memberInput.trim()
        setMemberError(null)

        if (!username) {
            setMemberError('Vui lòng nhập tên tài khoản thành viên')
            return
        }

        if (normalizedSelf && username.toLowerCase() === normalizedSelf) {
            setMemberError('Bạn đã mặc định là thành viên của nhóm')
            return
        }

        const alreadyAdded = selectedMembers.some(
            (m) => m.toLowerCase() === username.toLowerCase()
        )
        if (alreadyAdded) {
            setMemberError(`"${username}" đã có trong danh sách thành viên`)
            return
        }

        setSelectedMembers((prev) => [...prev, username])
        setMemberInput('')
    }

    const handleMemberInputKeyDown = (
        event: KeyboardEvent<HTMLInputElement>
    ) => {
        if (event.key === 'Enter') {
            event.preventDefault()
            handleAddMemberByInput()
        }
    }

    const handleToggleContact = (name: string) => {
        setMemberError(null)
        setSelectedMembers((prev) => {
            const exists = prev.some(
                (item) => item.toLowerCase() === name.toLowerCase()
            )
            if (exists) {
                return prev.filter(
                    (item) => item.toLowerCase() !== name.toLowerCase()
                )
            }
            return [...prev, name]
        })
    }

    const handleRemoveMember = (name: string) => {
        setSelectedMembers((prev) => prev.filter((item) => item !== name))
    }

    // Gửi form Kết bạn
    const handleSubmitFriend = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        setError(null)

        if (!trimmedFriend) {
            setError('Vui lòng nhập tên tài khoản muốn kết bạn')
            return
        }

        if (normalizedSelf && trimmedFriend.toLowerCase() === normalizedSelf) {
            setError('Bạn không thể kết bạn với chính mình')
            return
        }

        if (existingFriendConv) {
            handleOpenExisting(existingFriendConv.id)
            return
        }

        if (!onAddFriend) {
            onClose()
            return
        }

        try {
            setSubmitting(true)
            await onAddFriend(trimmedFriend, greeting.trim() || undefined)
            onClose()
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Không thể kết bạn với người dùng này'
            )
        } finally {
            setSubmitting(false)
        }
    }

    // Gửi form Tạo nhóm chat
    const handleSubmitGroup = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        setError(null)
        setMemberError(null)
        setCanJoinExistingRoom(false)

        if (!trimmedGroup) {
            setError('Vui lòng nhập tên nhóm chat')
            return
        }

        if (existingGroupConv) {
            handleOpenExisting(existingGroupConv.id)
            return
        }

        // Nếu người dùng đã gõ tên thành viên trong ô nhập nhưng quên bấm "Thêm", tự động gộp vào danh sách
        let membersToCreate = selectedMembers
        const pendingMember = memberInput.trim()
        if (pendingMember) {
            if (normalizedSelf && pendingMember.toLowerCase() === normalizedSelf) {
                setMemberError('Bạn đã mặc định là thành viên của nhóm')
                return
            }

            const alreadyAdded = selectedMembers.some(
                (m) => m.toLowerCase() === pendingMember.toLowerCase()
            )
            if (!alreadyAdded) {
                membersToCreate = [...selectedMembers, pendingMember]
                setSelectedMembers(membersToCreate)
            }
            setMemberInput('')
        }

        if (membersToCreate.length === 0) {
            setError('Vui lòng thêm ít nhất 1 thành viên vào nhóm chat')
            return
        }

        if (!onCreateGroup) {
            onClose()
            return
        }

        try {
            setSubmitting(true)
            await onCreateGroup(trimmedGroup, membersToCreate, sendInvite)
            onClose()
        } catch (err) {
            const message =
                err instanceof Error
                    ? err.message
                    : 'Không thể tạo nhóm chat mới'
            setError(message)
            if (onJoinGroup && isRoomExistError(message)) {
                setCanJoinExistingRoom(true)
            }
        } finally {
            setSubmitting(false)
        }
    }

    const handleJoinExistingGroup = async () => {
        if (!onJoinGroup || !trimmedGroup || submitting) return

        try {
            setSubmitting(true)
            setError(null)
            await onJoinGroup(trimmedGroup)
            onClose()
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Không thể tham gia nhóm chat'
            )
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <div
            className="new-chat-modal__backdrop"
            onClick={handleBackdropClick}
            role="presentation"
        >
            <div
                className="new-chat-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="new-chat-modal-title"
            >
                {/* Header của popup */}
                <div className="new-chat-modal__header">
                    <h3
                        id="new-chat-modal-title"
                        className="new-chat-modal__title"
                    >
                        Thêm bạn &amp; Tạo nhóm
                    </h3>
                    <button
                        type="button"
                        className="new-chat-modal__close"
                        aria-label="Đóng hộp thoại"
                        onClick={onClose}
                        disabled={submitting}
                    >
                        ×
                    </button>
                </div>

                {/* Chuyển chế độ Kết bạn / Tạo nhóm */}
                <div className="new-chat-modal__tabs" role="tablist">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'friend'}
                        className={`new-chat-modal__tab ${
                            activeTab === 'friend'
                                ? 'new-chat-modal__tab--active'
                                : ''
                        }`}
                        onClick={() => handleSwitchTab('friend')}
                        disabled={submitting}
                    >
                        <svg
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                        >
                            <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                            <circle cx="8.5" cy="7" r="4" />
                            <line x1="20" y1="8" x2="20" y2="14" />
                            <line x1="23" y1="11" x2="17" y2="11" />
                        </svg>
                        <span>Kết bạn mới</span>
                    </button>

                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'group'}
                        className={`new-chat-modal__tab ${
                            activeTab === 'group'
                                ? 'new-chat-modal__tab--active'
                                : ''
                        }`}
                        onClick={() => handleSwitchTab('group')}
                        disabled={submitting}
                    >
                        <svg
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                        >
                            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                            <circle cx="9" cy="7" r="4" />
                            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                        </svg>
                        <span>Tạo nhóm chat</span>
                    </button>
                </div>

                {/* Nội dung Tab 1: Kết bạn */}
                {activeTab === 'friend' ? (
                    <form
                        className="new-chat-modal__body"
                        onSubmit={handleSubmitFriend}
                    >
                        <p className="new-chat-modal__hint">
                            Nhập tên tài khoản của người khác để kết bạn và bắt
                            đầu cuộc trò chuyện mới.
                        </p>

                        <div className="new-chat-modal__field">
                            <label htmlFor="friend-username-input">
                                Tên tài khoản
                            </label>
                            <input
                                id="friend-username-input"
                                type="text"
                                placeholder="Nhập tên đăng nhập (vd: ti, minhanh)..."
                                value={friendUsername}
                                onChange={(e) => {
                                    setFriendUsername(e.target.value)
                                    setError(null)
                                }}
                                autoFocus
                                disabled={submitting}
                            />
                        </div>

                        {existingFriendConv && (
                            <div className="new-chat-modal__notice">
                                <span>
                                    <strong>{existingFriendConv.name}</strong>{' '}
                                    đã có trong danh sách hội thoại của bạn.
                                </span>
                                <button
                                    type="button"
                                    className="new-chat-modal__notice-btn"
                                    onClick={() =>
                                        handleOpenExisting(
                                            existingFriendConv.id
                                        )
                                    }
                                >
                                    Mở hội thoại
                                </button>
                            </div>
                        )}

                        <div className="new-chat-modal__field">
                            <label htmlFor="friend-greeting-input">
                                Lời chào kết bạn (tùy chọn)
                            </label>
                            <textarea
                                id="friend-greeting-input"
                                rows={2}
                                placeholder="Nhập lời chào để bắt đầu trò chuyện ngay..."
                                value={greeting}
                                onChange={(e) => setGreeting(e.target.value)}
                                disabled={submitting}
                            />
                            <div className="new-chat-modal__quick-chips">
                                {QUICK_GREETINGS.map((sample) => (
                                    <button
                                        key={sample}
                                        type="button"
                                        className="new-chat-modal__quick-chip"
                                        onClick={() => setGreeting(sample)}
                                        disabled={submitting}
                                    >
                                        {sample}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {error && (
                            <p
                                className="new-chat-modal__error"
                                role="alert"
                            >
                                {error}
                            </p>
                        )}

                        <div className="new-chat-modal__footer">
                            <button
                                type="button"
                                className="new-chat-modal__btn new-chat-modal__btn--secondary"
                                onClick={onClose}
                                disabled={submitting}
                            >
                                Hủy
                            </button>
                            <button
                                type="submit"
                                className="new-chat-modal__btn new-chat-modal__btn--primary"
                                disabled={submitting}
                            >
                                {submitting
                                    ? 'Đang kiểm tra...'
                                    : existingFriendConv
                                      ? 'Mở cuộc trò chuyện'
                                      : 'Kết bạn & Nhắn tin'}
                            </button>
                        </div>
                    </form>
                ) : (
                    /* Nội dung Tab 2: Tạo nhóm chat */
                    <form
                        className="new-chat-modal__body"
                        onSubmit={handleSubmitGroup}
                    >
                        <div className="new-chat-modal__field">
                            <label htmlFor="group-name-input">
                                Tên nhóm chat
                            </label>
                            <input
                                id="group-name-input"
                                type="text"
                                placeholder="Nhập tên nhóm (vd: Nhóm Đồ Án)..."
                                value={groupName}
                                onChange={(e) => {
                                    setGroupName(e.target.value)
                                    setError(null)
                                    setCanJoinExistingRoom(false)
                                }}
                                autoFocus
                                disabled={submitting}
                            />
                        </div>

                        {existingGroupConv && (
                            <div className="new-chat-modal__notice">
                                <span>
                                    Nhóm{' '}
                                    <strong>{existingGroupConv.name}</strong> đã
                                    có trong danh sách của bạn.
                                </span>
                                <button
                                    type="button"
                                    className="new-chat-modal__notice-btn"
                                    onClick={() =>
                                        handleOpenExisting(existingGroupConv.id)
                                    }
                                >
                                    Mở nhóm
                                </button>
                            </div>
                        )}

                        <div className="new-chat-modal__field">
                            <div className="new-chat-modal__label-row">
                                <label htmlFor="group-member-input">
                                    Thêm thành viên
                                </label>
                                <span className="new-chat-modal__count">
                                    Đã chọn {selectedMembers.length} người
                                </span>
                            </div>

                            {/* Ô nhập tên tài khoản thành viên mới */}
                            <div className="new-chat-modal__member-row">
                                <input
                                    id="group-member-input"
                                    type="text"
                                    placeholder="Nhập tên tài khoản để mời vào nhóm..."
                                    value={memberInput}
                                    onChange={(e) => {
                                        setMemberInput(e.target.value)
                                        setMemberError(null)
                                    }}
                                    onKeyDown={handleMemberInputKeyDown}
                                    disabled={submitting}
                                />
                                <button
                                    type="button"
                                    className="new-chat-modal__add-member-btn"
                                    onClick={handleAddMemberByInput}
                                    disabled={submitting}
                                >
                                    Thêm
                                </button>
                            </div>

                            {memberError && (
                                <p className="new-chat-modal__field-error">
                                    {memberError}
                                </p>
                            )}

                            {/* Danh sách chip thành viên đã chọn */}
                            {selectedMembers.length > 0 && (
                                <div className="new-chat-modal__chips">
                                    {selectedMembers.map((member) => (
                                        <span
                                            key={member}
                                            className="new-chat-modal__chip"
                                        >
                                            <span className="new-chat-modal__chip-avatar">
                                                {member.charAt(0).toUpperCase()}
                                            </span>
                                            <span>{member}</span>
                                            <button
                                                type="button"
                                                aria-label={`Xóa ${member}`}
                                                onClick={() =>
                                                    handleRemoveMember(member)
                                                }
                                                disabled={submitting}
                                            >
                                                ×
                                            </button>
                                        </span>
                                    ))}
                                </div>
                            )}

                            {/* Danh sách bạn bè đã từng trò chuyện để tick chọn nhanh */}
                            {availableContacts.length > 0 && (
                                <div className="new-chat-modal__contacts">
                                    <span className="new-chat-modal__contacts-title">
                                        Chọn nhanh từ danh sách trò chuyện
                                    </span>
                                    <div className="new-chat-modal__contacts-list">
                                        {availableContacts.map((contact) => {
                                            const checked =
                                                selectedMembers.some(
                                                    (m) =>
                                                        m.toLowerCase() ===
                                                        contact.name.toLowerCase()
                                                )
                                            return (
                                                <label
                                                    key={contact.id}
                                                    className={`new-chat-modal__contact-item ${
                                                        checked
                                                            ? 'new-chat-modal__contact-item--checked'
                                                            : ''
                                                    }`}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={checked}
                                                        onChange={() =>
                                                            handleToggleContact(
                                                                contact.name
                                                            )
                                                        }
                                                        disabled={submitting}
                                                    />
                                                    <span className="new-chat-modal__contact-avatar">
                                                        {contact.name
                                                            .charAt(0)
                                                            .toUpperCase()}
                                                    </span>
                                                    <span className="new-chat-modal__contact-name">
                                                        {contact.name}
                                                    </span>
                                                </label>
                                            )
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>

                        <label className="new-chat-modal__checkbox">
                            <input
                                type="checkbox"
                                checked={sendInvite}
                                onChange={(e) =>
                                    setSendInvite(e.target.checked)
                                }
                                disabled={submitting}
                            />
                            <span>
                                Gửi tin nhắn mời vào nhóm cho các thành viên đã
                                chọn
                            </span>
                        </label>

                        {error && (
                            <div className="new-chat-modal__error" role="alert">
                                <p>{error}</p>
                                {canJoinExistingRoom && (
                                    <button
                                        type="button"
                                        className="new-chat-modal__notice-btn"
                                        onClick={handleJoinExistingGroup}
                                        disabled={submitting}
                                    >
                                        Tham gia nhóm &ldquo;{trimmedGroup}
                                        &rdquo;
                                    </button>
                                )}
                            </div>
                        )}

                        <div className="new-chat-modal__footer">
                            <button
                                type="button"
                                className="new-chat-modal__btn new-chat-modal__btn--secondary"
                                onClick={onClose}
                                disabled={submitting}
                            >
                                Hủy
                            </button>
                            <button
                                type="submit"
                                className="new-chat-modal__btn new-chat-modal__btn--primary"
                                disabled={submitting}
                            >
                                {submitting
                                    ? 'Đang tạo nhóm...'
                                    : existingGroupConv
                                      ? 'Mở nhóm chat'
                                      : 'Tạo nhóm chat'}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    )
}

export default NewConversationModal
