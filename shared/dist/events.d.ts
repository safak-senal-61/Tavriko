export declare const SOCKET_EVENTS: {
    readonly CREATE_ROOM: "room:create";
    readonly JOIN_ROOM: "room:join";
    readonly LEAVE_ROOM: "room:leave";
    readonly TOGGLE_READY: "room:toggle_ready";
    readonly START_GAME: "room:start_game";
    readonly KICK_PLAYER: "room:kick_player";
    /** Oda sahibi bir oyuncunun lobi sohbetini susturur/açar. */
    readonly MUTE_PLAYER: "room:mute_player";
    readonly UPDATE_ROOM_SETTINGS: "room:update_settings";
    /** Oyun bittikten sonra aynı oda ve aynı ayarlarla yeni oturum başlatır (yalnızca oda sahibi). */
    readonly REPLAY_GAME: "room:replay";
    readonly FIND_MATCH: "matchmaking:find";
    readonly CANCEL_MATCH: "matchmaking:cancel";
    readonly MATCH_FOUND: "matchmaking:found";
    readonly ROOM_STATE_SYNC: "room:state_sync";
    readonly COUNTDOWN_TICK: "game:countdown_tick";
    readonly QUESTION_START: "game:question_start";
    readonly TIMER_TICK: "game:timer_tick";
    readonly PLAYER_ANSWERED: "game:player_answered";
    readonly ROUND_RESULT: "game:round_result";
    readonly GAME_OVER: "game:game_over";
    readonly PLAYER_DISCONNECTED: "game:player_disconnected";
    readonly PLAYER_RECONNECTED: "game:player_reconnected";
    /** 1v1: rakip maçtan çıktı (başlamadan önce ise maç iptal edilir). */
    readonly OPPONENT_LEFT: "game:opponent_left";
    /** 1v1: maçtan erken çıkan oyuncuya uygulanan altın cezası. */
    readonly QUIT_PENALTY: "game:quit_penalty";
    readonly SUBMIT_ANSWER: "game:submit_answer";
    readonly USE_JOKER: "game:use_joker";
    readonly JOKER_RESULT: "game:joker_result";
    readonly JOKER_RETRY: "game:joker_retry";
    readonly SEND_EMOTE: "game:send_emote";
    readonly EMOTE_RECEIVED: "game:emote_received";
    readonly LOBBY_CHAT: "room:lobby_chat";
    readonly LOBBY_MESSAGE: "room:lobby_message";
    readonly GET_PUBLIC_ROOMS: "room:get_public_rooms";
    readonly PUBLIC_ROOMS_UPDATE: "room:public_rooms_update";
    readonly CHALLENGE_FRIEND: "social:challenge_friend";
    readonly CHALLENGE_RECEIVED: "social:challenge_received";
    readonly ERROR: "system:error";
};
export type SocketEventName = typeof SOCKET_EVENTS[keyof typeof SOCKET_EVENTS];
