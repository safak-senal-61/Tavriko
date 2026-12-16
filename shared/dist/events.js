"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SOCKET_EVENTS = void 0;
exports.SOCKET_EVENTS = {
    // Connection & Room Management
    CREATE_ROOM: 'room:create',
    JOIN_ROOM: 'room:join',
    LEAVE_ROOM: 'room:leave',
    TOGGLE_READY: 'room:toggle_ready',
    START_GAME: 'room:start_game',
    KICK_PLAYER: 'room:kick_player',
    /** Oda sahibi bir oyuncunun lobi sohbetini susturur/açar. */
    MUTE_PLAYER: 'room:mute_player',
    UPDATE_ROOM_SETTINGS: 'room:update_settings',
    /** Oyun bittikten sonra aynı oda ve aynı ayarlarla yeni oturum başlatır (yalnızca oda sahibi). */
    REPLAY_GAME: 'room:replay',
    // Matchmaking
    FIND_MATCH: 'matchmaking:find',
    CANCEL_MATCH: 'matchmaking:cancel',
    MATCH_FOUND: 'matchmaking:found',
    // Gameplay Flow (Server -> Client)
    ROOM_STATE_SYNC: 'room:state_sync',
    COUNTDOWN_TICK: 'game:countdown_tick',
    QUESTION_START: 'game:question_start',
    TIMER_TICK: 'game:timer_tick',
    PLAYER_ANSWERED: 'game:player_answered',
    ROUND_RESULT: 'game:round_result',
    GAME_OVER: 'game:game_over',
    PLAYER_DISCONNECTED: 'game:player_disconnected',
    PLAYER_RECONNECTED: 'game:player_reconnected',
    /** 1v1: rakip maçtan çıktı (başlamadan önce ise maç iptal edilir). */
    OPPONENT_LEFT: 'game:opponent_left',
    /** 1v1: maçtan erken çıkan oyuncuya uygulanan altın cezası. */
    QUIT_PENALTY: 'game:quit_penalty',
    // Gameplay Flow (Client -> Server)
    SUBMIT_ANSWER: 'game:submit_answer',
    USE_JOKER: 'game:use_joker',
    JOKER_RESULT: 'game:joker_result',
    JOKER_RETRY: 'game:joker_retry',
    // Social & Chat
    SEND_EMOTE: 'game:send_emote',
    EMOTE_RECEIVED: 'game:emote_received',
    LOBBY_CHAT: 'room:lobby_chat',
    LOBBY_MESSAGE: 'room:lobby_message',
    GET_PUBLIC_ROOMS: 'room:get_public_rooms',
    PUBLIC_ROOMS_UPDATE: 'room:public_rooms_update',
    CHALLENGE_FRIEND: 'social:challenge_friend',
    CHALLENGE_RECEIVED: 'social:challenge_received',
    // System
    ERROR: 'system:error',
};
