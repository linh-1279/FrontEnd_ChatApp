import { useEffect, useRef, useState } from 'react'

import '../conversations.css'

type UserMenuProps = {
    currentUserName: string
    currentUserEmail?: string
    onOpenProfile?: () => void
    onLogout?: () => Promise<void> | void
    onBeforeOpen?: () => void
}

function UserMenu({
    currentUserName,
    currentUserEmail,
    onOpenProfile,
    onLogout,
    onBeforeOpen
}: UserMenuProps) {
    const [isOpen, setIsOpen] = useState(false)
    const [loggingOut, setLoggingOut] = useState(false)
    const menuRef = useRef<HTMLDivElement>(null)

    const displayName = currentUserName.trim() || 'Người dùng'
    const avatarLetter = displayName.charAt(0).toUpperCase()

    // Đóng dropdown khi bấm ra ngoài hoặc nhấn phím Esc
    useEffect(() => {
        if (!isOpen) return

        const handleClickOutside = (event: MouseEvent) => {
            if (
                !loggingOut &&
                menuRef.current &&
                !menuRef.current.contains(event.target as Node)
            ) {
                setIsOpen(false)
            }
        }

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && !loggingOut) {
                setIsOpen(false)
            }
        }

        document.addEventListener('mousedown', handleClickOutside)
        window.addEventListener('keydown', handleKeyDown)

        return () => {
            document.removeEventListener('mousedown', handleClickOutside)
            window.removeEventListener('keydown', handleKeyDown)
        }
    }, [isOpen, loggingOut])

    const handleToggle = () => {
        if (loggingOut) return
        setIsOpen((prev) => {
            const next = !prev
            if (next) {
                onBeforeOpen?.()
            }
            return next
        })
    }

    const handleProfileClick = () => {
        if (loggingOut) return
        setIsOpen(false)
        onOpenProfile?.()
    }

    const handleLogoutClick = async () => {
        if (!onLogout || loggingOut) return

        try {
            setLoggingOut(true)
            await onLogout()
            setIsOpen(false)
        } finally {
            setLoggingOut(false)
        }
    }

    return (
        <div className="user-menu" ref={menuRef}>
            <button
                type="button"
                className={`user-menu__trigger ${isOpen ? 'user-menu__trigger--active' : ''
                    }`}
                aria-haspopup="menu"
                aria-expanded={isOpen}
                aria-controls="user-menu-dropdown"
                aria-label="Mở menu tài khoản"
                title={`Tài khoản: ${displayName}`}
                onClick={handleToggle}
            >
                <span className="conversation-sidebar__user-avatar">
                    {avatarLetter}
                </span>
                <span className="user-menu__status-dot" aria-hidden="true" />
            </button>

            {isOpen && (
                <div
                    id="user-menu-dropdown"
                    className="user-menu__dropdown"
                    role="menu"
                    aria-label="Menu tài khoản"
                >
                    {/* Thông tin tóm tắt tài khoản */}
                    <div className="user-menu__profile">
                        <div className="user-menu__profile-avatar">
                            {avatarLetter}
                        </div>
                        <div className="user-menu__profile-info">
                            <p className="user-menu__profile-name">
                                {displayName}
                            </p>
                            {currentUserEmail && (
                                <span className="user-menu__profile-email">
                                    {currentUserEmail}
                                </span>
                            )}
                            <span className="user-menu__profile-status">
                                ● Đang trực tuyến
                            </span>
                        </div>
                    </div>

                    <div className="user-menu__divider" />

                    {/* Mục Thông tin tài khoản */}
                    <button
                        type="button"
                        role="menuitem"
                        className="user-menu__item"
                        onClick={handleProfileClick}
                        disabled={loggingOut}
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
                            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                            <circle cx="12" cy="7" r="4" />
                        </svg>
                        <span>Thông tin tài khoản</span>
                    </button>

                    {/* Mục Đăng xuất */}
                    <button
                        type="button"
                        role="menuitem"
                        className="user-menu__item user-menu__item--danger"
                        onClick={handleLogoutClick}
                        disabled={loggingOut}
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
                            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                            <polyline points="16 17 21 12 16 7" />
                            <line x1="21" y1="12" x2="9" y2="12" />
                        </svg>
                        <span>
                            {loggingOut ? 'Đang đăng xuất...' : 'Đăng xuất'}
                        </span>
                    </button>
                </div>
            )}
        </div>
    )
}

export default UserMenu
