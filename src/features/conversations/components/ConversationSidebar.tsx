import { useAppDispatch, useAppSelector } from '../../../app/hooks'
import { selectConversation } from '../conversationSlice'
import ConversationItem from './ConversationItem'

type Props = {
    onCreateRoom: () => void
}

function ConversationSidebar({ onCreateRoom }: Props) {
    const dispatch = useAppDispatch()
    const conversations = useAppSelector(
        state => state.conversations.conversations
    )
    const selectedConversation = useAppSelector(
        state => state.conversations.selectedConversation
    )
    return (
        <div className="conversation-sidebar">
            <div className="conversation-sidebar-header">
                <h2>ChatApp</h2>
                <button onClick={onCreateRoom} title="tạo phòng mới">+</button>
            </div>
            <div className="conversation-sidebar-search">
                <input type="text" placeholder="Tìm kiếm cuộc trò chuyện"/>
            </div>
            <div className="conversation-sidebar-list">
                {conversations.length === 0 ? (
                    <p className="conversation-empty">Chưa có cuộc trò chuyện</p>
                ): (
                    conversations.map(conversation => (
                        <ConversationItem
                            key={`${conversation.type}-${conversation.name}`}
                            conversation={conversation}
                            isSelected={
                                selectedConversation?.id === conversation.id 
                            }
                            onSelect={(id) => dispatch(selectConversation(conversations.find(c => c.id === id) ?? null))}>
                        </ConversationItem>
                    ))
                )}
                </div>
            </div>
    )
}

export default ConversationSidebar