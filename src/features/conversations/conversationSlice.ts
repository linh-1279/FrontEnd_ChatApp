import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

/*
// Dữ liệu ban đầu của phần cuộc trò chuyện
type ConversationState = {
    conversations: unknown[]
    selectedConversation: unknown | null
    loading: boolean
    error: string | null
}

const initialState: ConversationState = {
    conversations: [],
    selectedConversation: null,
    loading: false,
    error: null
}

const conversationSlice = createSlice({
    name: 'conversations',
    initialState,
    reducers: {}
})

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
    reducers:{
        setConversations(state, action: PayloadAction<Conversation[]>){
            state.conversations = action.payload
        },
        selectConversations(state, action: PayloadAction<Conversation>){
            state.selectedConversation = action.payload
        },
        addConversations(state, action: PayloadAction<Conversation>){
            state.conversations.unshift(action.payload)
        },
        removeConversations(state, action: PayloadAction<string>){
            state.conversations = state.conversations.filter(
                conversation => conversation.name !== action.payload)
            if(state.selectedConversation?.name === action.payload){
                state.selectedConversation = null
            }
        },   
        clearConversations(state){
            state.conversations = []
            state.selectedConversation = null
        }
    }
})

export const {
    setConversations, selectConversations,
    addConversations, removeConversations,
    clearConversations} = conversationSlice.actions

export default conversationSlice.reducer