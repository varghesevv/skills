// GENERATED FILE: do not edit by hand.
// Made by openapi-typescript from docs/openapi.json. After an API change, run `make openapi`
// and then `make api-types` (or `npm run api:types` in frontend/), and commit both files.
// CI fails when this file does not match docs/openapi.json. Name the types in api/types.ts.

export interface paths {
  '/api/v1/admin-handover': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * Open Requests
     * @description The OWNER: the open requests, oldest first.
     */
    get: operations['open_requests_api_v1_admin_handover_get']
    put?: never
    /**
     * Ask
     * @description The ADMIN of a church (never the OWNER, who hands over the OWNER role instead) asks the
     *     OWNER to let them hand over. Name the new ADMIN, a member of the church (SEARCHER or above),
     *     and, if you lead a home group with others in it, its new leader, a member of it (it may be the
     *     new ADMIN; `409 successor_required` without one). Nothing changes until the OWNER decides; one
     *     request is open at a time (`409 admin_handover_open`). The OWNER is told.
     */
    post: operations['ask_api_v1_admin_handover_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/admin-handover/mine': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * Mine
     * @description Your open request, if any.
     */
    get: operations['mine_api_v1_admin_handover_mine_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/admin-handover/{request_id}/accept': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Accept
     * @description The OWNER accepts. In one transaction the named member becomes the ADMIN (keeping any group
     *     they lead), the named member leads the old ADMIN's group, and the old ADMIN becomes a provider
     *     or a searcher, set by the OWNER (or a VERIFIER, if they are alone in their group). Fails if
     *     anyone named is no longer eligible (`409 successor_not_member`, `409 request_stale`): decline
     *     the request then.
     */
    post: operations['accept_api_v1_admin_handover__request_id__accept_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/admin-handover/{request_id}/decline': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Decline
     * @description The OWNER declines; nothing changes, and the ADMIN is told.
     */
    post: operations['decline_api_v1_admin_handover__request_id__decline_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/admin-handover/{request_id}/withdraw': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Withdraw
     * @description Withdraw your open request; the OWNER is told.
     */
    post: operations['withdraw_api_v1_admin_handover__request_id__withdraw_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/admin-invitations/accept': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Accept
     * @description Public: create the church, its first home group and its ADMIN, who leads it. The email
     *     address is the one invited. Rate limited per IP like sign-up.
     */
    post: operations['accept_api_v1_admin_invitations_accept_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/admin-invitations/lookup': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Lookup
     * @description Public: the church and the domain the invitation went to. The token is in the body, so it
     *     never reaches an access log of the API. Rate limited per IP; every failure is the same `404`.
     */
    post: operations['lookup_api_v1_admin_invitations_lookup_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/app/config': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * App Config
     * @description Public (no login): the login screen needs the right words before anyone signs in.
     */
    get: operations['app_config_api_v1_app_config_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/app/downloads': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * List Downloads
     * @description Test builds of the mobile app. Any logged-in person; nobody else can see them.
     */
    get: operations['list_downloads_api_v1_app_downloads_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/app/downloads/android/{version}': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * Download Android
     * @description The APK of one published version, with the bearer token like every other request.
     */
    get: operations['download_android_api_v1_app_downloads_android__version__get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/auth/forgot-password': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /** Forgot Password */
    post: operations['forgot_password_api_v1_auth_forgot_password_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/auth/login': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /** Login */
    post: operations['login_api_v1_auth_login_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/auth/logout': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /** Logout */
    post: operations['logout_api_v1_auth_logout_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/auth/refresh': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /** Refresh */
    post: operations['refresh_api_v1_auth_refresh_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/auth/reset-password': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /** Reset Password */
    post: operations['reset_password_api_v1_auth_reset_password_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/auth/signup': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Signup
     * @description Public. Creates a PENDING person in the chosen home group and tells its leader; or, for
     *     someone asking to be placed, a PENDING person in the church and tells every leader in it.
     */
    post: operations['signup_api_v1_auth_signup_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/chat/conversations': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /** Conversations */
    get: operations['conversations_api_v1_chat_conversations_get']
    put?: never
    /**
     * Start
     * @description Start a conversation with a provider, or return the one that exists (`200`).
     */
    post: operations['start_api_v1_chat_conversations_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/chat/conversations/{conversation_id}': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * Conversation
     * @description One conversation of the person (the list shows only one page of them). `404` for anyone
     *     else's, as for an id that does not exist.
     */
    get: operations['conversation_api_v1_chat_conversations__conversation_id__get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/chat/conversations/{conversation_id}/messages': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * Messages
     * @description Newest first; `before_seq` is the cursor.
     */
    get: operations['messages_api_v1_chat_conversations__conversation_id__messages_get']
    put?: never
    /**
     * Send
     * @description Send a message. Idempotent: the same `client_message_id` returns the stored one (`200`).
     */
    post: operations['send_api_v1_chat_conversations__conversation_id__messages_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/chat/conversations/{conversation_id}/read': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /** Read */
    post: operations['read_api_v1_chat_conversations__conversation_id__read_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/chat/conversations/{conversation_id}/report': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Report
     * @description Report the conversation to the OWNER. One open report per person and conversation:
     *     reporting again returns it (`200`).
     */
    post: operations['report_api_v1_chat_conversations__conversation_id__report_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/chat/conversations/{conversation_id}/settings': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    /** Settings Update */
    put: operations['settings_update_api_v1_chat_conversations__conversation_id__settings_put']
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/chat/devices': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Register Device
     * @description Remember this phone's push address (`201` new, `200` known: the app may repeat it at each
     *     start and whenever Firebase gives it a new one).
     */
    post: operations['register_device_api_v1_chat_devices_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/chat/devices/{device_id}': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    post?: never
    /**
     * Forget Device
     * @description Stop pushing to this phone (sign-out). `404` for an address that is not the person's.
     */
    delete: operations['forget_device_api_v1_chat_devices__device_id__delete']
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/chat/unread': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /** Unread */
    get: operations['unread_api_v1_chat_unread_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/churches': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * List Churches
     * @description Public: the open churches by name. No contact details.
     */
    get: operations['list_churches_api_v1_churches_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/churches/{church_id}/admin': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    /**
     * Change Admin
     * @description The OWNER replaces the ADMIN of another church with one of its members, in one
     *     transaction: the successor becomes the ADMIN directly (keeping any group they lead), the old
     *     ADMIN stays as a provider or a searcher, set by the OWNER, and nobody is flagged. If the old
     *     ADMIN leads a home group they keep leading it, as a VERIFIER: the OWNER does not appoint home
     *     group leaders (D-56), and the new ADMIN may appoint another later. The OWNER's own church
     *     changes ADMIN only by a handover (`409 owner_church`).
     */
    put: operations['change_admin_api_v1_churches__church_id__admin_put']
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/churches/{church_id}/home-groups': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * List Home Groups
     * @description Public: the open home groups of an open church, each with its leader's name.
     */
    get: operations['list_home_groups_api_v1_churches__church_id__home_groups_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/communities/at': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * At
     * @description The community a pin falls in, such as "Al Barsha 1"; `null` when it is in none we know.
     */
    get: operations['at_api_v1_communities_at_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/communities/outlines': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * Outlines Of
     * @description The outlines of the named communities, to shade them on a map. Unknown names are left
     *     out.
     */
    get: operations['outlines_of_api_v1_communities_outlines_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/freelancers/me': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /** Get Me */
    get: operations['get_me_api_v1_freelancers_me_get']
    /** Update Me */
    put: operations['update_me_api_v1_freelancers_me_put']
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/freelancers/me/labels': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    /**
     * Replace Labels
     * @description Replace the person's whole label set. Skill levels attach to a specific skill.
     */
    put: operations['replace_labels_api_v1_freelancers_me_labels_put']
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/freelancers/me/skill-suggestions': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * My Skill Suggestions
     * @description The skills I have suggested that still wait for the OWNER (decision D-63).
     */
    get: operations['my_skill_suggestions_api_v1_freelancers_me_skill_suggestions_get']
    put?: never
    /**
     * Suggest Skill
     * @description Suggests a skill missing from the list; the OWNER approves or declines it.
     */
    post: operations['suggest_skill_api_v1_freelancers_me_skill_suggestions_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/freelancers/me/skill-suggestions/{suggestion_id}': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    post?: never
    /** Withdraw Skill Suggestion */
    delete: operations['withdraw_skill_suggestion_api_v1_freelancers_me_skill_suggestions__suggestion_id__delete']
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/freelancers/me/unavailability': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /** List Unavailability */
    get: operations['list_unavailability_api_v1_freelancers_me_unavailability_get']
    put?: never
    /** Add Unavailability */
    post: operations['add_unavailability_api_v1_freelancers_me_unavailability_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/freelancers/me/unavailability/{period_id}': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    /** Update Unavailability */
    put: operations['update_unavailability_api_v1_freelancers_me_unavailability__period_id__put']
    post?: never
    /** Delete Unavailability */
    delete: operations['delete_unavailability_api_v1_freelancers_me_unavailability__period_id__delete']
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/freelancers/{freelancer_id}': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /** Public Profile */
    get: operations['public_profile_api_v1_freelancers__freelancer_id__get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/freelancers/{freelancer_id}/ratings': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /** Freelancer Ratings */
    get: operations['freelancer_ratings_api_v1_freelancers__freelancer_id__ratings_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/freelancers/{freelancer_id}/reveal-mobile': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Reveal Mobile
     * @description The only place a provider's mobile number is returned to a member (the leaders' own
     *     screens are the other, and are logged).
     *
     *     Every call is recorded, and each person has an hourly and a daily limit.
     */
    post: operations['reveal_mobile_api_v1_freelancers__freelancer_id__reveal_mobile_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/group-invitations/lookup': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Lookup Group Invitation
     * @description Public: the church and group a link leads to, for the sign-up screen. The token is in the
     *     body, not the path, so it never reaches an access log of the API. Rate limited per IP; every
     *     failure (no such link, expired, revoked, group closed) is the same `404`.
     */
    post: operations['lookup_group_invitation_api_v1_group_invitations_lookup_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/home-groups/{group_id}/area': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    /**
     * Change Area
     * @description Set or clear the area a home group meets in, in a few words (up to 120 characters). It is
     *     public: anyone choosing a group sees it, unlike the location. Only the group's leader; someone
     *     who may only see it gets `403 status_not_allowed`, anyone else `404`.
     */
    put: operations['change_area_api_v1_home_groups__group_id__area_put']
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/home-groups/{group_id}/capacity': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    /**
     * Change Capacity
     * @description Set how many a home group holds (1 to 1000), its leader and applicants included. Only the
     *     group's leader; someone who may only see it gets `403 status_not_allowed`, anyone else `404`.
     *     A capacity below the people already in it removes nobody: the group just takes nobody new.
     */
    put: operations['change_capacity_api_v1_home_groups__group_id__capacity_put']
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/home-groups/{group_id}/close': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Close Group
     * @description The leader of a home group closes it, being its last member (`409 group_not_empty`
     *     otherwise), by moving into another open group of the church, in one transaction. A VERIFIER
     *     becomes a provider or a searcher, recorded as set by the church's ADMIN; an ADMIN or the OWNER
     *     keeps their status (`former_leader_status: keep`). The group is kept, with the date it closed,
     *     and links to it and moves into it end. `404` for anyone but its leader.
     */
    post: operations['close_group_api_v1_home_groups__group_id__close_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/home-groups/{group_id}/leader': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    /**
     * Change Leader
     * @description Replace the leader of a home group, or hand on your own, with a successor from its members
     *     (PENDING or above), in one transaction. The successor becomes a VERIFIER (unless higher); a
     *     stepping-down VERIFIER stays as a provider or a searcher, set by you, and nobody they admitted
     *     is flagged. An ADMIN of the group's church or the OWNER; `404` for any other. An ADMIN or the
     *     OWNER hand on only their own group, and keep their status (`former_leader_status: keep`).
     */
    put: operations['change_leader_api_v1_home_groups__group_id__leader_put']
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/home-groups/{group_id}/location': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * Read Location
     * @description Where an open home group meets: an address, place name or Google Maps link, or `null`. Its
     *     members (SEARCHER or above), its leader, the ADMIN of its church and the OWNER; `404` for
     *     anyone else. `can_edit` says whether the caller may change it.
     */
    get: operations['read_location_api_v1_home_groups__group_id__location_get']
    /**
     * Change Location
     * @description Set or clear where a home group meets. Only the group's leader; someone who may only see
     *     it (a member, the ADMIN of its church, the OWNER) gets `403 status_not_allowed`, anyone else
     *     `404`.
     */
    put: operations['change_location_api_v1_home_groups__group_id__location_put']
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/home-groups/{group_id}/meeting': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    /**
     * Change Meeting
     * @description Set the day of the week the group meets, and when it starts and finishes (the finish after
     *     the start, the same day). Public: anyone choosing a group sees it. Only the group's leader;
     *     someone who may only see it gets `403 status_not_allowed`, anyone else `404`.
     */
    put: operations['change_meeting_api_v1_home_groups__group_id__meeting_put']
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/home-groups/{group_id}/pin': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    /**
     * Change Pin
     * @description Set, move or clear where a home group meets on a map (`pin: null` clears it). Seen by the
     *     same people as its location. Only the group's leader; someone who may only see it gets
     *     `403 status_not_allowed`, anyone else `404`.
     */
    put: operations['change_pin_api_v1_home_groups__group_id__pin_put']
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/labels': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /** List Labels */
    get: operations['list_labels_api_v1_labels_get']
    put?: never
    /** Create Label */
    post: operations['create_label_api_v1_labels_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/labels/suggestions': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * List Suggestions
     * @description The skills providers have suggested, oldest first, waiting for the OWNER.
     */
    get: operations['list_suggestions_api_v1_labels_suggestions_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/labels/suggestions/{suggestion_id}/approve': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Approve Suggestion
     * @description Adds the skill, under a corrected name if given, ticked for the person who suggested it.
     */
    post: operations['approve_suggestion_api_v1_labels_suggestions__suggestion_id__approve_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/labels/suggestions/{suggestion_id}/decline': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /** Decline Suggestion */
    post: operations['decline_suggestion_api_v1_labels_suggestions__suggestion_id__decline_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/labels/{label_id}': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    /**
     * Update Label
     * @description Rename or deactivate a label. Labels are never hard-deleted.
     */
    patch: operations['update_label_api_v1_labels__label_id__patch']
    trace?: never
  }
  '/api/v1/me': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * Me
     * @description The caller, as the church trust model shows them. A revoked person gets it too, to see why
     *     they have no access.
     */
    get: operations['me_api_v1_me_get']
    /**
     * Update Me
     * @description Change your own name or mobile number (a field left out keeps its value).
     */
    put: operations['update_me_api_v1_me_put']
    post?: never
    /**
     * Close Me
     * @description Close your own account (this is the stores' "delete account"). The password is asked
     *     again. The record stays, the personal details go. A leader steps down first; the OWNER hands
     *     over; a revoked person stays on their church's list.
     */
    delete: operations['close_me_api_v1_me_delete']
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/me/application': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    /**
     * Update Application
     * @description While pending: choose another home group (even in another church) or another status to
     *     apply for. Vouches already received still count; a newly chosen leader is notified.
     */
    put: operations['update_application_api_v1_me_application_put']
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/me/apply-provider': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Apply Provider
     * @description A searcher asks to become a provider. They keep searching, make a vouch link in the usual
     *     way, and their leader is notified. `409 not_searcher` for everyone else; asking again changes
     *     nothing.
     */
    post: operations['apply_provider_api_v1_me_apply_provider_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/me/feedback': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * My Feedback
     * @description The feedback I sent, newest first, with what the OWNER made of it.
     */
    get: operations['my_feedback_api_v1_me_feedback_get']
    put?: never
    /**
     * Send Feedback
     * @description Tell the OWNER about a bug, a missing feature or an idea (decision D-65). Any admitted
     *     member may; `page` is where they were on the site.
     */
    post: operations['send_feedback_api_v1_me_feedback_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/me/home-offers': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Add Home
     * @description Offer your home for a home group at one weekly time; you become a PENDING_HOST. An
     *     applicant's home waits until they are admitted. Not a leader (`403 status_not_allowed`). The
     *     church's ADMIN is told.
     */
    post: operations['add_home_api_v1_me_home_offers_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/me/home-offers/{offer_id}': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    /**
     * Change Home
     * @description Change a home offer no group meets in yet (`409 home_in_use`).
     */
    put: operations['change_home_api_v1_me_home_offers__offer_id__put']
    post?: never
    /**
     * Withdraw Home
     * @description Withdraw a home offer. If a group meets there you stop hosting it: it keeps its details,
     *     and the church's ADMIN is told.
     */
    delete: operations['withdraw_home_api_v1_me_home_offers__offer_id__delete']
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/me/leader-offer': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    /**
     * Offer To Lead
     * @description Offer to lead a home group, or change your open offer: when you are free each week, your
     *     own public area and how far you will travel. Only a PROVIDER (`403 status_not_allowed`): a
     *     searcher need not have a testimony (D-66). The church's ADMIN is told of a new offer.
     */
    put: operations['offer_to_lead_api_v1_me_leader_offer_put']
    post?: never
    /**
     * Withdraw Leader Offer
     * @description Withdraw your open offer to lead.
     */
    delete: operations['withdraw_leader_offer_api_v1_me_leader_offer_delete']
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/me/notifications': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * List Notifications
     * @description Newest first. Clients poll this (every 60 seconds while open); `unread_count` is for a
     *     badge. A notification holds a kind and the person it is about, never a number.
     */
    get: operations['list_notifications_api_v1_me_notifications_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/me/notifications/read-all': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /** Read All Notifications */
    post: operations['read_all_notifications_api_v1_me_notifications_read_all_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/me/notifications/{notification_id}/read': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /** Read Notification */
    post: operations['read_notification_api_v1_me_notifications__notification_id__read_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/me/to-do': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * To Do
     * @description How many things wait for you in each leader's menu, for the small numbers on Leader, Admin
     *     and Owner: `leader` (applicants and provider requests in scope, people to re-check, moves
     *     waiting for your agreement), `admin` (open home group requests in scope, and a handover of the
     *     OWNER role offered to you), `owner` (the ADMINs' open requests to hand over). Zero for whatever
     *     is not yours.
     */
    get: operations['to_do_api_v1_me_to_do_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/me/volunteering': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * Mine
     * @description Your host status, your open offer to lead, and your home offers (open or in use).
     */
    get: operations['mine_api_v1_me_volunteering_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/me/vouch-link': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * Vouch Link
     * @description Your one vouch link, made the first time you ask; it does not expire and is not replaced.
     *     For a PENDING applicant, or a SEARCHER who applies to provide (`409 not_applying` otherwise).
     *     It ends when you are admitted, declined or leave.
     */
    get: operations['vouch_link_api_v1_me_vouch_link_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/me/vouches': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /** Vouches Received */
    get: operations['vouches_received_api_v1_me_vouches_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/me/vouches-given': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /** Vouches Given */
    get: operations['vouches_given_api_v1_me_vouches_given_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/move-requests': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * List Moves
     * @description The moves that concern you, as the member or as the leader of either group, newest first.
     */
    get: operations['list_moves_api_v1_move_requests_get']
    put?: never
    /**
     * Ask
     * @description Ask to move to another home group of your church. Asking is your agreement; the leader of
     *     the group you leave and the leader of the group you join are told and must agree too. A leader
     *     steps down through succession before moving (`409 leads_a_group`).
     */
    post: operations['ask_api_v1_move_requests_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/move-requests/{request_id}/agree': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Agree
     * @description The leader of either group agrees (the member agreed by asking). The member moves in the
     *     same transaction as the last agreement. `404` for anyone it does not concern.
     */
    post: operations['agree_api_v1_move_requests__request_id__agree_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/move-requests/{request_id}/cancel': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Cancel
     * @description The member or the leader of either group ends an open move; the other side is told.
     */
    post: operations['cancel_api_v1_move_requests__request_id__cancel_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/owner/chat-reports': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * List Reports
     * @description Reports newest first; `handled=false` for the open ones. No message text here.
     */
    get: operations['list_reports_api_v1_owner_chat_reports_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/owner/chat-reports/{report_id}/handle': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /** Handle */
    post: operations['handle_api_v1_owner_chat_reports__report_id__handle_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/owner/chat-reports/{report_id}/messages': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * Read Messages
     * @description A page of the reported conversation, oldest first. Each call is logged (who and when).
     */
    get: operations['read_messages_api_v1_owner_chat_reports__report_id__messages_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/owner/churches': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * List Churches
     * @description Every church (open ones first), with its ADMIN and counts of open groups, members and
     *     revoked people. Paged: `limit` (1 to 100, default 50), `offset`.
     */
    get: operations['list_churches_api_v1_owner_churches_get']
    put?: never
    /**
     * Invite Admin
     * @description Invite the ADMIN of a new church. The church exists once they accept. The link token is
     *     shown once; only a hash is kept. There is no mail service yet, so the OWNER shares the link.
     */
    post: operations['invite_admin_api_v1_owner_churches_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/owner/churches/invitations': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * List Invitations
     * @description The undecided invitations, newest first. Paged: `limit` (1 to 100, default 50), `offset`.
     */
    get: operations['list_invitations_api_v1_owner_churches_invitations_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/owner/churches/invitations/{invitation_id}': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    post?: never
    /** Cancel Invitation */
    delete: operations['cancel_invitation_api_v1_owner_churches_invitations__invitation_id__delete']
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/owner/churches/{church_id}/close': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Close Church
     * @description Close a church other than your own: it, all its home groups and all its members' accounts
     *     are closed together and kept, with the date, for the history. Nobody is revoked or flagged;
     *     the church's revoked people stay on its list, so they still cannot sign up again. Former
     *     members sign up again in another church. `409 owner_church` for the OWNER's own church.
     */
    post: operations['close_church_api_v1_owner_churches__church_id__close_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/owner/contact-views': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * Contact Views List
     * @description Who looked at whose mobile number on a leader's screen, and when, newest first (never the
     *     number). Paged: `limit` (1 to 100, default 50), `offset`; filter by `viewer_id` or
     *     `person_id`. Rows older than the retention (12 months) are deleted by `purge-contact-views`.
     */
    get: operations['contact_views_list_api_v1_owner_contact_views_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/owner/feedback': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * Feedback List
     * @description All feedback, newest first, optionally of one `status`. Paged: `limit` (1 to 100, default
     *     50) and `offset`.
     */
    get: operations['feedback_list_api_v1_owner_feedback_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/owner/feedback/{feedback_id}': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    /**
     * Mark Feedback
     * @description Mark feedback new, planned, done or won't do. The sender is told of planned, done and
     *     won't do.
     */
    patch: operations['mark_feedback_api_v1_owner_feedback__feedback_id__patch']
    trace?: never
  }
  '/api/v1/owner/handover': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * Current Handover
     * @description The open proposal that concerns you (as the outgoing OWNER or the chosen ADMIN), if any.
     */
    get: operations['current_handover_api_v1_owner_handover_get']
    put?: never
    /**
     * Propose Handover
     * @description Propose to hand the OWNER role to the ADMIN of another church. Name a new ADMIN for your own
     *     church and a new leader for your group (each may be left out only when nobody else is in the
     *     church or group, and you then keep that role). Nothing changes until the chosen ADMIN accepts;
     *     one proposal is open at a time (`409 handover_open`).
     */
    post: operations['propose_handover_api_v1_owner_handover_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/owner/handover/{request_id}/accept': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Accept Handover
     * @description The chosen ADMIN accepts. In one transaction they become the OWNER (and stay the ADMIN of
     *     their own church), the OWNER's church gets its new ADMIN and its group its new leader, and the
     *     outgoing OWNER becomes a provider or a searcher (or keeps a role nobody can take over).
     */
    post: operations['accept_handover_api_v1_owner_handover__request_id__accept_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/owner/handover/{request_id}/cancel': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Cancel Handover
     * @description Either side withdraws an open proposal; the other side is told.
     */
    post: operations['cancel_handover_api_v1_owner_handover__request_id__cancel_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/placements': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * List Waiting
     * @description The people in my church who joined without choosing a group and wait for a leader to place
     *     them, longest waiting first. Only for someone who leads an open group (`409 no_home_group`).
     *     Paged: `limit` (1 to 100, default 50) and `offset`.
     */
    get: operations['list_waiting_api_v1_placements_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/placements/{person_id}/take': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Take
     * @description Take the person into the group I lead. They become an ordinary PENDING applicant there and
     *     leave every other leader's list. `409 not_waiting` when another leader took them first, they
     *     chose a group themselves or they left; `409 group_full` when my group has no room.
     */
    post: operations['take_api_v1_placements__person_id__take_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/places/find': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * Find
     * @description Where an address most likely is on a map; null when it cannot be found.
     */
    get: operations['find_api_v1_places_find_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/ratings': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Create Rating
     * @description Rate a provider 1 to 5. One rating per person and provider; use PUT to change it.
     */
    post: operations['create_rating_api_v1_ratings_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/ratings/{rating_id}': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    /** Update Rating */
    put: operations['update_rating_api_v1_ratings__rating_id__put']
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/reports': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * List Reports
     * @description The reports you may run. An ADMIN sees only those limited to their own church.
     */
    get: operations['list_reports_api_v1_reports_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/reports/runs': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /** List Runs */
    get: operations['list_runs_api_v1_reports_runs_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/reports/runs/{run_id}/download': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /** Download Run */
    get: operations['download_run_api_v1_reports_runs__run_id__download_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/reports/schedules': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /** List Schedules */
    get: operations['list_schedules_api_v1_reports_schedules_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/reports/schedules/{report_name}': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    /**
     * Update Schedule
     * @description Change when a report runs. The worker picks the change up within a minute.
     */
    put: operations['update_schedule_api_v1_reports_schedules__report_name__put']
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/reports/{name}': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * Run On Demand
     * @description Run a report now and return it as JSON or CSV. Nothing is stored.
     */
    get: operations['run_on_demand_api_v1_reports__name__get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/reports/{name}/run': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Run And Store
     * @description Run a report for a window and keep its files. Repeating a finished run does nothing.
     */
    post: operations['run_and_store_api_v1_reports__name__run_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/search/freelancers': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * Search
     * @description Find providers: open accounts of PROVIDER or above with at least one skill.
     */
    get: operations['search_api_v1_search_freelancers_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/setup/complete': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Complete
     * @description Public, with the setup code: the OWNER's details and password, the real details of every
     *     leader in the initial config, and the wording of the conditions, which is fixed from then on.
     *     The code stops working; each leader's set-your-password link is written to the server log.
     *     The OWNER then signs in as usual.
     */
    post: operations['complete_api_v1_setup_complete_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/setup/lookup': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Lookup
     * @description Public, with the one-time setup code from the server log (story S100): the church, the
     *     people named in the initial config with their placeholder details, and the default wording of
     *     the verification conditions. A wrong code, or a setup that is complete, is `400
     *     invalid_setup_code`. Rate limited per IP.
     */
    post: operations['lookup_api_v1_setup_lookup_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/step-down-requests': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * Open Requests
     * @description The open requests an ADMIN decides (their church's; the OWNER's: every church's), oldest
     *     first.
     */
    get: operations['open_requests_api_v1_step_down_requests_get']
    put?: never
    /**
     * Ask
     * @description A VERIFIER asks the ADMIN of their church to appoint who leads their home group from now
     *     on, with an optional reason (up to 500 characters). They keep leading until it is decided;
     *     one request is open at a time (`409 step_down_open`). The ADMIN is told. An ADMIN or the OWNER
     *     hand on their own group instead (`403 status_not_allowed`).
     */
    post: operations['ask_api_v1_step_down_requests_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/step-down-requests/mine': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * Mine
     * @description Your open request, if any.
     */
    get: operations['mine_api_v1_step_down_requests_mine_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/step-down-requests/{request_id}/appoint': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Appoint
     * @description Appoint who leads the group from now on: a member of it, or a member of another group of
     *     the church (SEARCHER or PROVIDER) who moves in to lead it (`409 group_full` when it has no
     *     room). In one transaction they become its leader (a VERIFIER unless higher) and the leader
     *     stepping down stays in the group as `former_leader_status`. `409 successor_not_member` for
     *     anyone else; `409 request_stale` when the leader no longer leads that group (decline it).
     */
    post: operations['appoint_api_v1_step_down_requests__request_id__appoint_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/step-down-requests/{request_id}/decline': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Decline
     * @description Decline; the leader keeps leading and is told.
     */
    post: operations['decline_api_v1_step_down_requests__request_id__decline_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/step-down-requests/{request_id}/withdraw': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Withdraw
     * @description Withdraw your open request; the ADMIN is told.
     */
    post: operations['withdraw_api_v1_step_down_requests__request_id__withdraw_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/trust-model/conditions': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * Conditions
     * @description The conditions the OWNER set when Skills was set up (docs/verification.md, "What verified
     *     means"): the searcher conditions, then the provider conditions, each in order. A verifier
     *     confirms those for the status they admit someone to, so anyone who has joined may read them.
     *     Empty when Skills was set up without them.
     */
    get: operations['conditions_api_v1_trust_model_conditions_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/verifier/applicants': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * Applicants
     * @description PENDING applicants in scope, the most vouched first. No phone numbers. Filter by
     *     `home_group_id`.
     */
    get: operations['applicants_api_v1_verifier_applicants_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/verifier/conditions': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * Conditions
     * @description The conditions a verifier ticks before Admit (story S100, D-66): the searcher conditions,
     *     then the provider conditions, each in order. Empty when Skills was set up without them.
     */
    get: operations['conditions_api_v1_verifier_conditions_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/verifier/flagged': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * Flagged
     * @description People to re-check in scope, by name. Filter by `home_group_id`.
     */
    get: operations['flagged_api_v1_verifier_flagged_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/verifier/group-invitations': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * List Group Invitations
     * @description The links into your home group that still work (the tokens are not shown again).
     */
    get: operations['list_group_invitations_api_v1_verifier_group_invitations_get']
    put?: never
    /**
     * Create Group Invitation
     * @description A new link into your own home group. The token is shown once; only a hash is kept.
     */
    post: operations['create_group_invitation_api_v1_verifier_group_invitations_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/verifier/group-invitations/{invitation_id}': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    post?: never
    /** Revoke Group Invitation */
    delete: operations['revoke_group_invitation_api_v1_verifier_group_invitations__invitation_id__delete']
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/verifier/members': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * Members
     * @description Admitted people in scope, by name. Filter by `status`, `home_group_id`, `church_id`
     *     or `name` (a part of the name, any case).
     */
    get: operations['members_api_v1_verifier_members_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/verifier/people/{person_id}': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * Person
     * @description One person in scope, with their history, chain of trust and mobile number. Each call is
     *     logged (who looked at whom, never the number); `404` for anyone out of scope.
     */
    get: operations['person_api_v1_verifier_people__person_id__get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/verifier/people/{person_id}/admit': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Admit
     * @description Admit an applicant as a searcher or a provider. A provider needs a live vouch from
     *     someone besides you (`409 not_enough_vouches`). `confirmed_conditions` must be the wording of
     *     every searcher condition, followed for a provider by every provider condition, in order
     *     (`409 conditions_not_confirmed`). A searcher admitted with `christian` (and the provider
     *     conditions after the searcher ones) is a searcher marked Christian (D-67).
     */
    post: operations['admit_api_v1_verifier_people__person_id__admit_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/verifier/people/{person_id}/christian': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Confirm Christian
     * @description Confirm the provider conditions (such as a credible testimony) for a searcher in your
     *     scope, who becomes a searcher marked Christian and may then vouch and lead (D-67).
     *     `confirmed_conditions` must be the wording of every provider condition, in order
     *     (`409 conditions_not_confirmed`); a person who is not a searcher is `409 not_searcher`, and one
     *     already confirmed `409 already_confirmed`.
     */
    post: operations['confirm_christian_api_v1_verifier_people__person_id__christian_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/verifier/people/{person_id}/decline': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Decline
     * @description Close an application. Nobody is revoked, and the person can sign up again.
     */
    post: operations['decline_api_v1_verifier_people__person_id__decline_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/verifier/people/{person_id}/move': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Move
     * @description An ADMIN (of the person's church) or the OWNER moves an admitted member to another open home
     *     group of the church, without the agreements a move by request needs. A leader steps down first
     *     (`409 leads_a_group`); the member is told, and so are both leaders.
     */
    post: operations['move_api_v1_verifier_people__person_id__move_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/verifier/people/{person_id}/reconfirm': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Reconfirm
     * @description Clear the re-check flag of a person in scope. You become the new link in their chain of
     *     trust. `409 not_flagged` if there is no flag.
     */
    post: operations['reconfirm_api_v1_verifier_people__person_id__reconfirm_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/verifier/people/{person_id}/status': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    /**
     * Set Status
     * @description Revoke a person in scope who is below you, or reinstate a revoked one into a home group
     *     (`home_group_id`). A leader is replaced first (`409 successor_required`). A revocation made
     *     by a higher leader cannot be undone by a lower one (`403 status_not_allowed`).
     */
    put: operations['set_status_api_v1_verifier_people__person_id__status_put']
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/verifier/revoked': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * Revoked
     * @description Revoked people in scope, by name. Filter by `home_group_id` (the group they were in).
     */
    get: operations['revoked_api_v1_verifier_revoked_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/volunteers': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * Board
     * @description The open offers of your church (the ADMIN's; the OWNER's own church only): the leaders,
     *     and each home not in use with the leaders free at its time.
     */
    get: operations['board_api_v1_volunteers_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/volunteers/pair': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Pair
     * @description Start a home group from a volunteer leader and a volunteer home, in one step: the group
     *     takes the home's location, area, time and capacity; the leader moves in as its VERIFIER and
     *     the host as a member, a HOST. `409 offer_closed`, `leader_unavailable`, `host_not_admitted`,
     *     `not_free` (the leader is not free at the home's time), `group_name_taken`.
     */
    post: operations['pair_api_v1_volunteers_pair_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/vouch-links/lookup': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Lookup Vouch Link
     * @description Who a vouch link is for. The token is in the body, not the path, so it never reaches an
     *     access log of the API. Rate limited per IP; every failure is the same `404`.
     */
    post: operations['lookup_vouch_link_api_v1_vouch_links_lookup_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/vouch-links/vouch': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    /**
     * Vouch Through Link
     * @description Vouch for the person the link is for: once each, never for yourself, and at most
     *     `VOUCH_MAX_PER_DAY` a day.
     */
    post: operations['vouch_through_link_api_v1_vouch_links_vouch_post']
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/vouches/{vouch_id}': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    get?: never
    put?: never
    post?: never
    /**
     * Withdraw Vouch
     * @description Take back your vouch, until the applicant is admitted.
     */
    delete: operations['withdraw_vouch_api_v1_vouches__vouch_id__delete']
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/api/v1/workhosts/me/ratings': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * My Ratings
     * @description The ratings the caller gave (a SEARCHER or above). The path keeps its older name.
     */
    get: operations['my_ratings_api_v1_workhosts_me_ratings_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/health': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * Health
     * @description Liveness: the process is up. Also tells which build is running.
     */
    get: operations['health_health_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
  '/health/ready': {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    /**
     * Ready
     * @description Readiness: the database answers.
     */
    get: operations['ready_health_ready_get']
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
}
export type webhooks = Record<string, never>
export interface components {
  schemas: {
    /** AdminAccepted */
    AdminAccepted: {
      /**
       * Church Id
       * Format: uuid
       */
      church_id: string
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Status */
      status: string
    }
    /**
     * AdminChange
     * @description Replace the ADMIN of a church (the OWNER's own church changes only by a handover).
     */
    AdminChange: {
      /**
       * Former Admin Status
       * @enum {string}
       */
      former_admin_status: 'provider' | 'searcher'
      /**
       * Successor Id
       * Format: uuid
       */
      successor_id: string
    }
    /** AdminChanged */
    AdminChanged: {
      admin: components['schemas']['IdName']
      church: components['schemas']['IdName']
      /** Former Admin Keeps Leading */
      former_admin_keeps_leading: boolean
    }
    /**
     * AdminHandoverAsk
     * @description An ADMIN asks the OWNER to let them hand over, naming who takes over.
     */
    AdminHandoverAsk: {
      /**
       * Former Admin Status
       * @default provider
       * @enum {string}
       */
      former_admin_status: 'provider' | 'searcher'
      /**
       * New Admin Id
       * Format: uuid
       */
      new_admin_id: string
      /** Reason */
      reason?: string | null
      /** Successor Leader Id */
      successor_leader_id?: string | null
    }
    /**
     * AdminHandoverCurrent
     * @description The ADMIN's open request, if there is one.
     */
    AdminHandoverCurrent: {
      request: components['schemas']['AdminHandoverOut'] | null
    }
    /**
     * AdminHandoverList
     * @description The open requests the OWNER decides, oldest first.
     */
    AdminHandoverList: {
      /** Items */
      items: components['schemas']['AdminHandoverOut'][]
    }
    /** AdminHandoverOut */
    AdminHandoverOut: {
      admin: components['schemas']['IdName']
      church: components['schemas']['IdName']
      /**
       * Created At
       * Format: date-time
       */
      created_at: string
      /** Former Admin Status */
      former_admin_status: string
      /**
       * Id
       * Format: uuid
       */
      id: string
      new_admin: components['schemas']['IdName']
      /** Reason */
      reason: string | null
      successor_leader: components['schemas']['IdName'] | null
    }
    /** AdminInvitationAccept */
    AdminInvitationAccept: {
      /** Full Name */
      full_name: string
      /** Home Group Area */
      home_group_area: string
      /** Home Group Name */
      home_group_name: string
      /** Mobile Number */
      mobile_number: string
      /**
       * Password
       * Format: password
       */
      password: string
      /** Token */
      token: string
    }
    /**
     * AdminInvitationInfo
     * @description What the person invited sees before accepting: the church, and where the invitation was
     *     sent (the domain only).
     */
    AdminInvitationInfo: {
      /** Church Name */
      church_name: string
      /** Email Domain */
      email_domain: string
    }
    /** AdminInvitationLookup */
    AdminInvitationLookup: {
      /** Token */
      token: string
    }
    /** AdminReportOut */
    AdminReportOut: {
      /**
       * Conversation Id
       * Format: uuid
       */
      conversation_id: string
      /**
       * Created At
       * Format: date-time
       */
      created_at: string
      /** Handled At */
      handled_at: string | null
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Note */
      note: string | null
      other: components['schemas']['NamedPerson']
      /**
       * Reason
       * @enum {string}
       */
      reason: 'spam' | 'harassment' | 'inappropriate' | 'scam' | 'other'
      reporter: components['schemas']['NamedPerson']
    }
    /** AdmitRequest */
    AdmitRequest: {
      /**
       * Christian
       * @default false
       */
      christian: boolean
      /**
       * Confirmed Conditions
       * @default []
       */
      confirmed_conditions: string[]
      /**
       * To
       * @enum {string}
       */
      to: 'searcher' | 'provider'
    }
    /** AdmitResult */
    AdmitResult: {
      /**
       * Christian
       * @default false
       */
      christian: boolean
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Requested Status */
      requested_status: string | null
      /** Status */
      status: string
    }
    /** AppConfig */
    AppConfig: {
      app: components['schemas']['AppVersions']
      /**
       * Currency
       * @default AED
       */
      currency: string
      homepage?: components['schemas']['Homepage'] | null
      /** Purpose */
      purpose?: string | null
      terminology: components['schemas']['Terminology']
    }
    /** AppVersions */
    AppVersions: {
      /** Latest Version */
      latest_version: string
      /** Min Version */
      min_version: string
    }
    /** ApplicantList */
    ApplicantList: {
      /** Items */
      items: components['schemas']['ApplicantRow'][]
      /** Total */
      total: number
    }
    /** ApplicantRow */
    ApplicantRow: {
      /**
       * Applied At
       * Format: date-time
       */
      applied_at: string
      /** Can Admit As Provider */
      can_admit_as_provider: boolean
      /** Full Name */
      full_name: string
      home_group: components['schemas']['IdName']
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Introduction */
      introduction?: string | null
      /** Requested Status */
      requested_status: string | null
      /** Status */
      status: string
      /** Vouch Count */
      vouch_count: number
      /** Vouchers */
      vouchers: components['schemas']['Voucher'][]
    }
    /** ApplicationUpdate */
    ApplicationUpdate: {
      /** Home Group Id */
      home_group_id?: string | null
      /** Requested Status */
      requested_status?: ('searcher' | 'provider') | null
    }
    /**
     * AreaChange
     * @description The area the group meets in, in a few words; public, unlike the location. Every group
     *     advertises one, so it cannot be cleared.
     */
    AreaChange: {
      /** Area */
      area: string
    }
    /**
     * CapacityChange
     * @description How many the group holds, its leader and applicants included. Lowering it below the people
     *     already in it removes nobody: the group just takes nobody new until people leave.
     */
    CapacityChange: {
      /** Capacity */
      capacity: number
    }
    /** ChainLink */
    ChainLink: {
      /** Full Name */
      full_name: string
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Status */
      status: string
    }
    /** ChristianRequest */
    ChristianRequest: {
      /**
       * Confirmed Conditions
       * @default []
       */
      confirmed_conditions: string[]
    }
    /** ChurchClosed */
    ChurchClosed: {
      /** Closed Accounts */
      closed_accounts: number
      /** Closed Groups */
      closed_groups: number
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Name */
      name: string
    }
    /** ChurchInvitationCreated */
    ChurchInvitationCreated: {
      /**
       * Expires At
       * Format: date-time
       */
      expires_at: string
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Token */
      token: string
    }
    /** ChurchInvitationList */
    ChurchInvitationList: {
      /** Items */
      items: components['schemas']['ChurchInvitationSummary'][]
      /** Total */
      total: number
    }
    /** ChurchInvitationSummary */
    ChurchInvitationSummary: {
      /** Church Name */
      church_name: string
      /**
       * Created At
       * Format: date-time
       */
      created_at: string
      /** Email */
      email: string
      /** Expired */
      expired: boolean
      /**
       * Expires At
       * Format: date-time
       */
      expires_at: string
      /**
       * Id
       * Format: uuid
       */
      id: string
    }
    /** ChurchInvite */
    ChurchInvite: {
      /** Church Name */
      church_name: string
      /**
       * Email
       * Format: email
       */
      email: string
    }
    /** ChurchList */
    ChurchList: {
      /** Items */
      items: components['schemas']['ChurchSummary'][]
    }
    /** ChurchListOwner */
    ChurchListOwner: {
      /** Items */
      items: components['schemas']['ChurchSummaryOwner'][]
      /** Total */
      total: number
    }
    /** ChurchSummary */
    ChurchSummary: {
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Name */
      name: string
    }
    /** ChurchSummaryOwner */
    ChurchSummaryOwner: {
      /** Admin Id */
      admin_id?: string | null
      /** Admin Name */
      admin_name: string
      /** Closed At */
      closed_at: string | null
      /** Groups */
      groups: number
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Members */
      members: number
      /** Name */
      name: string
      /** Open */
      open: boolean
      /** Revoked */
      revoked: number
    }
    /** CloseAccountRequest */
    CloseAccountRequest: {
      /**
       * Password
       * Format: password
       */
      password: string
    }
    /** CommunityAt */
    CommunityAt: {
      /** Community */
      community: string | null
    }
    /** CommunityOutline */
    CommunityOutline: {
      /** Name */
      name: string
      /** Polygons */
      polygons: [number, number][][][]
    }
    /** CommunityOutlines */
    CommunityOutlines: {
      /**
       * Attribution
       * @default © OpenStreetMap contributors
       */
      attribution: string
      /** Items */
      items: components['schemas']['CommunityOutline'][]
    }
    /** ContactViewList */
    ContactViewList: {
      /** Items */
      items: components['schemas']['ContactViewOut'][]
      /** Total */
      total: number
    }
    /**
     * ContactViewOut
     * @description One time a leader's screen showed a person's mobile number. Never the number itself.
     */
    ContactViewOut: {
      /**
       * Id
       * Format: uuid
       */
      id: string
      person: components['schemas']['IdName']
      /** Screen */
      screen: string
      /**
       * Viewed At
       * Format: date-time
       */
      viewed_at: string
      viewer: components['schemas']['IdName']
    }
    /** ConversationOut */
    ConversationOut: {
      /** Blocked */
      blocked: boolean
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Last Message At */
      last_message_at: string | null
      /** Last Message Preview */
      last_message_preview: string | null
      /** Muted */
      muted: boolean
      /**
       * My Side
       * @enum {string}
       */
      my_side: 'starter' | 'provider'
      other: components['schemas']['OtherPerson']
      /** Unread Count */
      unread_count: number
    }
    /** DeviceOut */
    DeviceOut: {
      /**
       * Id
       * Format: uuid
       */
      id: string
    }
    /**
     * DeviceRegister
     * @description A phone's push address (Firebase registration token).
     */
    DeviceRegister: {
      /**
       * Platform
       * @default android
       * @constant
       */
      platform: 'android'
      /** Token */
      token: string
    }
    /** DirectMove */
    DirectMove: {
      /**
       * Home Group Id
       * Format: uuid
       */
      home_group_id: string
    }
    /** DownloadList */
    DownloadList: {
      /** Items */
      items: components['schemas']['DownloadOut'][]
    }
    /** DownloadOut */
    DownloadOut: {
      /** Build */
      build: number
      /** Filename */
      filename: string
      /** Notes */
      notes: string
      /** Platform */
      platform: string
      /**
       * Released At
       * Format: date-time
       */
      released_at: string
      /** Sha256 */
      sha256: string
      /** Size Bytes */
      size_bytes: number
      /** Version */
      version: string
    }
    /**
     * FeedbackIn
     * @description A bug, a missing feature or an idea about the site, and the page it is about.
     */
    FeedbackIn: {
      /**
       * Kind
       * @enum {string}
       */
      kind: 'bug' | 'missing' | 'idea'
      /** Page */
      page?: string | null
      /** Text */
      text: string
    }
    /** FeedbackList */
    FeedbackList: {
      /** Items */
      items: components['schemas']['FeedbackRead'][]
      /** Total */
      total: number
    }
    /** FeedbackOut */
    FeedbackOut: {
      /**
       * Created At
       * Format: date-time
       */
      created_at: string
      /**
       * Id
       * Format: uuid
       */
      id: string
      /**
       * Kind
       * @enum {string}
       */
      kind: 'bug' | 'missing' | 'idea'
      /** Page */
      page: string | null
      /**
       * Status
       * @enum {string}
       */
      status: 'new' | 'planned' | 'done' | 'wont'
      /** Text */
      text: string
      /**
       * Updated At
       * Format: date-time
       */
      updated_at: string
    }
    /**
     * FeedbackRead
     * @description Feedback as the OWNER reads it: who sent it, and from which church. A sender who has left
     *     has an empty name.
     */
    FeedbackRead: {
      church: components['schemas']['IdName']
      /**
       * Created At
       * Format: date-time
       */
      created_at: string
      /**
       * Id
       * Format: uuid
       */
      id: string
      /**
       * Kind
       * @enum {string}
       */
      kind: 'bug' | 'missing' | 'idea'
      /** Page */
      page: string | null
      person: components['schemas']['IdName']
      /**
       * Status
       * @enum {string}
       */
      status: 'new' | 'planned' | 'done' | 'wont'
      /** Text */
      text: string
      /**
       * Updated At
       * Format: date-time
       */
      updated_at: string
    }
    /** FeedbackStatusIn */
    FeedbackStatusIn: {
      /**
       * Status
       * @enum {string}
       */
      status: 'new' | 'planned' | 'done' | 'wont'
    }
    /** FlaggedList */
    FlaggedList: {
      /** Items */
      items: components['schemas']['FlaggedRow'][]
      /** Total */
      total: number
    }
    /** FlaggedRow */
    FlaggedRow: {
      /** Full Name */
      full_name: string
      home_group: components['schemas']['IdName'] | null
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Status */
      status: string
      status_set_by: components['schemas']['NameRef'] | null
    }
    /** ForgotPasswordRequest */
    ForgotPasswordRequest: {
      /**
       * Email
       * Format: email
       */
      email: string
    }
    /** FreelancerLabelOut */
    FreelancerLabelOut: {
      label: components['schemas']['LabelOut']
      level?: components['schemas']['LabelOut'] | null
    }
    /** FreelancerMe */
    FreelancerMe: {
      /** About Me */
      about_me: string | null
      /** Business Address */
      business_address: string | null
      /**
       * Created At
       * Format: date-time
       */
      created_at: string
      /** Email */
      email: string
      /** Full Name */
      full_name: string | null
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Is Rate Negotiable */
      is_rate_negotiable: boolean
      /** Labels */
      labels: components['schemas']['FreelancerLabelOut'][]
      /** Mobile Number */
      mobile_number: string
      /** Nationality */
      nationality: string | null
      pin: components['schemas']['Pin'] | null
      /** Primary Language */
      primary_language: string | null
      /** Rate Currency */
      rate_currency: string | null
      /** Rate Per Hour */
      rate_per_hour: number | null
      /** Travel Radius Km */
      travel_radius_km: number | null
      /** Whatsapp Availability */
      whatsapp_availability: boolean
    }
    /**
     * FreelancerPublic
     * @description What a SEARCHER or above sees of a provider. Never the email or the mobile number.
     */
    FreelancerPublic: {
      /** About Me */
      about_me: string | null
      /** Average Rating */
      average_rating: number | null
      /** Business Address */
      business_address: string | null
      church: components['schemas']['IdName']
      /** Full Name */
      full_name: string | null
      home_group: components['schemas']['IdName']
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Is Rate Negotiable */
      is_rate_negotiable: boolean
      /** Labels */
      labels: components['schemas']['FreelancerLabelOut'][]
      my_rating?: components['schemas']['GivenRating'] | null
      /** Nationality */
      nationality: string | null
      /** Primary Language */
      primary_language: string | null
      /** Rate Currency */
      rate_currency: string | null
      /** Rate Per Hour */
      rate_per_hour: number | null
      /** Rating Count */
      rating_count: number
      /** Travel Radius Km */
      travel_radius_km: number | null
      /** Unavailable */
      unavailable: components['schemas']['UnavailabilityOut'][]
      /** Whatsapp Availability */
      whatsapp_availability: boolean
    }
    /**
     * FreelancerUpdate
     * @description Replaces the editable profile fields (PUT).
     */
    FreelancerUpdate: {
      /** About Me */
      about_me?: string | null
      /** Business Address */
      business_address?: string | null
      /** Full Name */
      full_name?: string | null
      /**
       * Is Rate Negotiable
       * @default false
       */
      is_rate_negotiable: boolean
      /** Mobile Number */
      mobile_number: string
      /** Nationality */
      nationality?: string | null
      pin?: components['schemas']['Pin'] | null
      /** Primary Language */
      primary_language?: string | null
      /** Rate Currency */
      rate_currency?: string | null
      /** Rate Per Hour */
      rate_per_hour?: number | string | null
      /** Travel Radius Km */
      travel_radius_km?: number | null
      /**
       * Whatsapp Availability
       * @default false
       */
      whatsapp_availability: boolean
    }
    /**
     * GivenRating
     * @description A rating a person gave, with the provider's name so they can recognise it.
     */
    GivenRating: {
      /** Comment */
      comment: string | null
      /**
       * Id
       * Format: uuid
       */
      id: string
      /**
       * Provider Id
       * Format: uuid
       */
      provider_id: string
      /** Provider Name */
      provider_name: string | null
      /**
       * Rated On
       * Format: date-time
       */
      rated_on: string
      /** Rating */
      rating: number
      /** Updated At */
      updated_at: string | null
    }
    /**
     * GroupClose
     * @description The leader closes their own group, being its last member, by moving into another group.
     */
    GroupClose: {
      /**
       * Former Leader Status
       * @enum {string}
       */
      former_leader_status: 'provider' | 'searcher' | 'keep'
      /**
       * Move To Group Id
       * Format: uuid
       */
      move_to_group_id: string
    }
    /** GroupClosed */
    GroupClosed: {
      closed_group: components['schemas']['IdName']
      joined_group: components['schemas']['IdName']
      /** Status */
      status: string
    }
    /** GroupInvitationCreated */
    GroupInvitationCreated: {
      /**
       * Expires At
       * Format: date-time
       */
      expires_at: string
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Token */
      token: string
    }
    /**
     * GroupInvitationInfo
     * @description What the sign-up screen shows for an invitation link.
     */
    GroupInvitationInfo: {
      /** Area */
      area?: string | null
      /** Church Name */
      church_name: string
      /** Home Group Name */
      home_group_name: string
      /** Leader Name */
      leader_name: string
      meeting?: components['schemas']['Meeting'] | null
      /** Places Left */
      places_left?: number | null
    }
    /** GroupInvitationList */
    GroupInvitationList: {
      /** Items */
      items: components['schemas']['GroupInvitationSummary'][]
    }
    /** GroupInvitationLookup */
    GroupInvitationLookup: {
      /** Token */
      token: string
    }
    /** GroupInvitationSummary */
    GroupInvitationSummary: {
      /**
       * Created At
       * Format: date-time
       */
      created_at: string
      /**
       * Expires At
       * Format: date-time
       */
      expires_at: string
      /**
       * Id
       * Format: uuid
       */
      id: string
    }
    /** GroupLocation */
    GroupLocation: {
      /** Area */
      area?: string | null
      /** Can Edit */
      can_edit: boolean
      /** Capacity */
      capacity?: number | null
      /** Community */
      community?: string | null
      /** Location */
      location: string | null
      meeting?: components['schemas']['Meeting'] | null
      pin?: components['schemas']['Pin'] | null
      /** Places Left */
      places_left?: number | null
    }
    /**
     * GroupPin
     * @description An open group of the church, for the ADMIN's map.
     */
    GroupPin: {
      /** Area */
      area: string | null
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Name */
      name: string
      pin: components['schemas']['Pin']
    }
    /** HTTPValidationError */
    HTTPValidationError: {
      /** Detail */
      detail?: components['schemas']['ValidationError'][]
    }
    /** HandoverAccepted */
    HandoverAccepted: {
      former_owner: components['schemas']['IdName']
      /** Former Owner Status */
      former_owner_status: string
      owner: components['schemas']['IdName']
    }
    /**
     * HandoverCurrent
     * @description The open request that concerns the caller, if there is one.
     */
    HandoverCurrent: {
      request: components['schemas']['HandoverOut'] | null
    }
    /** HandoverOut */
    HandoverOut: {
      /**
       * Created At
       * Format: date-time
       */
      created_at: string
      /** Former Owner Status */
      former_owner_status: string
      /**
       * Id
       * Format: uuid
       */
      id: string
      new_owner: components['schemas']['IdName']
      owner: components['schemas']['IdName']
      successor_admin: components['schemas']['IdName'] | null
      successor_leader: components['schemas']['IdName'] | null
    }
    /**
     * HandoverPropose
     * @description The OWNER proposes to hand over to the ADMIN of another church.
     */
    HandoverPropose: {
      /**
       * Former Owner Status
       * @default provider
       * @enum {string}
       */
      former_owner_status: 'provider' | 'searcher'
      /**
       * New Owner Id
       * Format: uuid
       */
      new_owner_id: string
      /** Successor Admin Id */
      successor_admin_id?: string | null
      /** Successor Leader Id */
      successor_leader_id?: string | null
    }
    /** HistoryEntry */
    HistoryEntry: {
      /**
       * At
       * Format: date-time
       */
      at: string
      changed_by: components['schemas']['NameRef'] | null
      /** From Status */
      from_status: string | null
      /** Kind */
      kind: string
      /** To Status */
      to_status: string
    }
    /** HomeGroupList */
    HomeGroupList: {
      /** Items */
      items: components['schemas']['HomeGroupSummary'][]
    }
    /** HomeGroupSummary */
    HomeGroupSummary: {
      /** Area */
      area?: string | null
      /** Community */
      community?: string | null
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Leader Name */
      leader_name: string
      meeting?: components['schemas']['Meeting'] | null
      /** Name */
      name: string
      /** Places Left */
      places_left?: number | null
    }
    /**
     * HomeOfferIn
     * @description Your home for a home group: where it is, its public area, the weekdays and the window of
     *     time it is free, and how many it holds.
     */
    HomeOfferIn: {
      /** Area */
      area: string
      /**
       * Capacity
       * @default 10
       */
      capacity: number
      /** Days */
      days: ('monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday')[]
      /** Location */
      location: string
      pin?: components['schemas']['Pin'] | null
      window: components['schemas']['TimeWindow']
    }
    /** HomeOfferOut */
    HomeOfferOut: {
      /** Area */
      area: string
      /** Capacity */
      capacity: number
      /** Days */
      days: ('monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday')[]
      group: components['schemas']['IdName'] | null
      host: components['schemas']['IdName']
      /** Host Admitted */
      host_admitted: boolean
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Location */
      location: string
      pin?: components['schemas']['Pin'] | null
      window: components['schemas']['TimeWindow']
    }
    /** HomeWithLeaders */
    HomeWithLeaders: {
      home: components['schemas']['HomeOfferOut']
      /** Leaders */
      leaders: components['schemas']['LeaderMatch'][]
    }
    /**
     * Homepage
     * @description The home page's title and blurb, from `homepage` in initial.json. Term tokens such as
     *     {freelancers} may appear, as in the app's own words.
     */
    Homepage: {
      /** Blurb */
      blurb: string
      /** Title */
      title: string
    }
    /** IdName */
    IdName: {
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Name */
      name: string
    }
    /** LabelCreate */
    LabelCreate: {
      /** Label Name */
      label_name: string
      /**
       * Label Type
       * @enum {string}
       */
      label_type: 'skill' | 'language' | 'timing' | 'skill_level'
    }
    /** LabelOut */
    LabelOut: {
      /**
       * Id
       * Format: uuid
       */
      id: string
      /**
       * Is Active
       * @default true
       */
      is_active: boolean
      /** Label Name */
      label_name: string
      /** Label Type */
      label_type: string
    }
    /** LabelSelection */
    LabelSelection: {
      /**
       * Label Id
       * Format: uuid
       */
      label_id: string
      /** Level Label Id */
      level_label_id?: string | null
    }
    /** LabelUpdate */
    LabelUpdate: {
      /** Is Active */
      is_active?: boolean | null
      /** Label Name */
      label_name?: string | null
    }
    /** LabelsUpdate */
    LabelsUpdate: {
      /** Labels */
      labels: components['schemas']['LabelSelection'][]
    }
    /**
     * LeaderChange
     * @description Replace the leader of a home group, or hand it on.
     *
     *     `former_leader_status` is what a stepping-down VERIFIER becomes (`provider` or `searcher`), or
     *     `keep` for an ADMIN or the OWNER handing on their own group.
     */
    LeaderChange: {
      /**
       * Former Leader Status
       * @enum {string}
       */
      former_leader_status: 'provider' | 'searcher' | 'keep'
      /**
       * Successor Id
       * Format: uuid
       */
      successor_id: string
    }
    /** LeaderChanged */
    LeaderChanged: {
      group: components['schemas']['IdName']
      leader: components['schemas']['IdName']
    }
    /**
     * LeaderMatch
     * @description A leader free on one of a home's days at a time inside its window: for each such day, the
     *     meeting the group would start with (the longest overlap that day).
     */
    LeaderMatch: {
      /** Km */
      km?: number | null
      /**
       * Leader Offer Id
       * Format: uuid
       */
      leader_offer_id: string
      /** Meetings */
      meetings: components['schemas']['Meeting'][]
    }
    /**
     * LeaderOfferIn
     * @description When you are free each week, and how far you will travel from your own area.
     */
    LeaderOfferIn: {
      /** Area */
      area: string
      /** Availability */
      availability: components['schemas']['Meeting'][]
      pin?: components['schemas']['Pin'] | null
      /** Travel Km */
      travel_km: number
    }
    /** LeaderOfferOut */
    LeaderOfferOut: {
      /** Area */
      area: string
      /** Availability */
      availability: components['schemas']['Meeting'][]
      /**
       * Id
       * Format: uuid
       */
      id: string
      person: components['schemas']['IdName']
      pin?: components['schemas']['Pin'] | null
      /** Travel Km */
      travel_km: number
    }
    /**
     * LocationChange
     * @description Where the group meets: an address, place name or Google Maps link; empty clears it.
     */
    LocationChange: {
      /** Location */
      location?: string | null
    }
    /** LoginRequest */
    LoginRequest: {
      /**
       * Email
       * Format: email
       */
      email: string
      /**
       * Password
       * Format: password
       */
      password: string
    }
    /**
     * Meeting
     * @description One day of the week, from `starts` to `ends` ("19:30" to "21:30"), the same day.
     */
    Meeting: {
      /**
       * Day
       * @enum {string}
       */
      day: 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday'
      /**
       * Ends
       * Format: time
       * @description When it finishes, after it starts, the same day
       */
      ends: string
      /**
       * Starts
       * Format: time
       * @description When it starts, 24-hour clock, such as 19:30
       */
      starts: string
    }
    /** MemberList */
    MemberList: {
      /** Items */
      items: components['schemas']['MemberRow'][]
      /** Total */
      total: number
    }
    /** MemberRow */
    MemberRow: {
      /**
       * Christian
       * @default false
       */
      christian: boolean
      /** Flagged For Recheck */
      flagged_for_recheck: boolean
      /** Full Name */
      full_name: string
      home_group: components['schemas']['IdName'] | null
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Status */
      status: string
      status_set_by: components['schemas']['NameRef'] | null
    }
    /** MessageOut */
    MessageOut: {
      /** Body */
      body: string
      /**
       * Conversation Id
       * Format: uuid
       */
      conversation_id: string
      /**
       * Created At
       * Format: date-time
       */
      created_at: string
      /**
       * Id
       * Format: uuid
       */
      id: string
      /**
       * Sender Side
       * @enum {string}
       */
      sender_side: 'starter' | 'provider'
      /** Seq */
      seq: number
    }
    /** MoveAgreements */
    MoveAgreements: {
      /** From Leader */
      from_leader: boolean
      /** Person */
      person: boolean
      /** To Leader */
      to_leader: boolean
    }
    /** MoveRequestCreate */
    MoveRequestCreate: {
      /**
       * Home Group Id
       * Format: uuid
       */
      home_group_id: string
    }
    /** MoveRequestList */
    MoveRequestList: {
      /** Items */
      items: components['schemas']['MoveRequestOut'][]
      /** Total */
      total: number
    }
    /** MoveRequestOut */
    MoveRequestOut: {
      agreed: components['schemas']['MoveAgreements']
      /**
       * Created At
       * Format: date-time
       */
      created_at: string
      from_group: components['schemas']['IdName']
      /**
       * Id
       * Format: uuid
       */
      id: string
      person: components['schemas']['IdName']
      /**
       * State
       * @enum {string}
       */
      state: 'open' | 'completed' | 'cancelled'
      to_group: components['schemas']['IdName']
    }
    /** Moved */
    Moved: {
      home_group: components['schemas']['IdName']
      person: components['schemas']['IdName']
    }
    /** MyVolunteering */
    MyVolunteering: {
      /** Home Offers */
      home_offers: components['schemas']['HomeOfferOut'][]
      /**
       * Host Status
       * @enum {string}
       */
      host_status: 'none' | 'pending_host' | 'host'
      leader_offer: components['schemas']['LeaderOfferOut'] | null
    }
    /** NameRef */
    NameRef: {
      /** Name */
      name: string
    }
    /** NamedPerson */
    NamedPerson: {
      /** Full Name */
      full_name: string | null
      /**
       * Id
       * Format: uuid
       */
      id: string
    }
    /** NotificationItem */
    NotificationItem: {
      /**
       * Created At
       * Format: date-time
       */
      created_at: string
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Kind */
      kind: string
      /** Read */
      read: boolean
      subject: components['schemas']['IdName'] | null
    }
    /** NotificationList */
    NotificationList: {
      /** Items */
      items: components['schemas']['NotificationItem'][]
      /** Total */
      total: number
      /** Unread Count */
      unread_count: number
    }
    /** OtherPerson */
    OtherPerson: {
      /** Closed */
      closed: boolean
      /** Full Name */
      full_name: string | null
      /**
       * Id
       * Format: uuid
       */
      id: string
    }
    /** Page[AdminReportOut] */
    Page_AdminReportOut_: {
      /** Items */
      items: components['schemas']['AdminReportOut'][]
      /** Page */
      page: number
      /** Page Size */
      page_size: number
      /** Total */
      total: number
    }
    /** Page[ConversationOut] */
    Page_ConversationOut_: {
      /** Items */
      items: components['schemas']['ConversationOut'][]
      /** Page */
      page: number
      /** Page Size */
      page_size: number
      /** Total */
      total: number
    }
    /** Page[GivenRating] */
    Page_GivenRating_: {
      /** Items */
      items: components['schemas']['GivenRating'][]
      /** Page */
      page: number
      /** Page Size */
      page_size: number
      /** Total */
      total: number
    }
    /** Page[PublicRating] */
    Page_PublicRating_: {
      /** Items */
      items: components['schemas']['PublicRating'][]
      /** Page */
      page: number
      /** Page Size */
      page_size: number
      /** Total */
      total: number
    }
    /** Page[ReportRunOut] */
    Page_ReportRunOut_: {
      /** Items */
      items: components['schemas']['ReportRunOut'][]
      /** Page */
      page: number
      /** Page Size */
      page_size: number
      /** Total */
      total: number
    }
    /** Page[SearchResult] */
    Page_SearchResult_: {
      /** Items */
      items: components['schemas']['SearchResult'][]
      /** Page */
      page: number
      /** Page Size */
      page_size: number
      /** Total */
      total: number
    }
    /** Paired */
    Paired: {
      group: components['schemas']['IdName']
    }
    /** Pairing */
    Pairing: {
      /**
       * Day
       * @enum {string}
       */
      day: 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday'
      /** Group Name */
      group_name: string
      /**
       * Home Offer Id
       * Format: uuid
       */
      home_offer_id: string
      /**
       * Leader Offer Id
       * Format: uuid
       */
      leader_offer_id: string
    }
    /**
     * PersonDetail
     * @description One person in scope. This is the only response outside the reveal endpoint with a number.
     */
    PersonDetail: {
      /**
       * Applied At
       * Format: date-time
       */
      applied_at: string
      /** Can Admit As Provider */
      can_admit_as_provider: boolean
      /** Chain Of Trust */
      chain_of_trust: components['schemas']['ChainLink'][]
      /**
       * Christian
       * @default false
       */
      christian: boolean
      church: components['schemas']['IdName']
      /** Flagged For Recheck */
      flagged_for_recheck: boolean
      /** Full Name */
      full_name: string
      /** History */
      history: components['schemas']['HistoryEntry'][]
      home_group: components['schemas']['IdName'] | null
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Introduction */
      introduction?: string | null
      /** Mobile Number */
      mobile_number: string
      /** Requested Status */
      requested_status: string | null
      /** Status */
      status: string
      status_set_by: components['schemas']['NameRef'] | null
      /** Vouches */
      vouches: components['schemas']['Voucher'][]
    }
    /**
     * PersonMeResponse
     * @description The calling person, as `GET /me` shows them (the status is never in the token).
     */
    PersonMeResponse: {
      /**
       * Christian
       * @default false
       */
      christian: boolean
      church: components['schemas']['IdName']
      /** Email */
      email: string
      /** Flagged For Recheck */
      flagged_for_recheck: boolean
      /** Full Name */
      full_name: string
      home_group: components['schemas']['IdName'] | null
      /**
       * Host Status
       * @default none
       * @enum {string}
       */
      host_status: 'none' | 'pending_host' | 'host'
      /**
       * Id
       * Format: uuid
       */
      id: string
      leader: components['schemas']['NameRef'] | null
      /** Mobile Number */
      mobile_number: string
      /** Placement Area */
      placement_area?: string | null
      /** Requested Status */
      requested_status: string | null
      /** Status */
      status: string
      status_set_by: components['schemas']['NameRef'] | null
      /**
       * User Type
       * @default person
       * @constant
       */
      user_type: 'person'
      /** Vouch Count */
      vouch_count: number
    }
    /** PersonUpdate */
    PersonUpdate: {
      /** Full Name */
      full_name?: string | null
      /** Mobile Number */
      mobile_number?: string | null
    }
    /** Pin */
    Pin: {
      /**
       * Lat
       * @description Latitude in degrees, such as 25.2048
       */
      lat: number
      /**
       * Lng
       * @description Longitude in degrees, such as 55.2708
       */
      lng: number
    }
    /**
     * PinChange
     * @description Where the group meets on a map; null clears it. Seen by the same people as the location
     *     (decision D-59).
     */
    PinChange: {
      pin?: components['schemas']['Pin'] | null
    }
    /**
     * Placed
     * @description The person is now a PENDING applicant in the leader's group.
     */
    Placed: {
      /**
       * Home Group
       * Format: uuid
       */
      home_group: string
      /**
       * Id
       * Format: uuid
       */
      id: string
    }
    /** PlacementList */
    PlacementList: {
      /** Items */
      items: components['schemas']['PlacementRow'][]
      /** Total */
      total: number
    }
    /**
     * PlacementRow
     * @description Someone who joined without choosing a group and asks the church's leaders to place them.
     */
    PlacementRow: {
      /** Area */
      area: string
      /**
       * Created At
       * Format: date-time
       */
      created_at: string
      /** Full Name */
      full_name: string
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Introduction */
      introduction: string | null
      /** Requested Status */
      requested_status: ('searcher' | 'provider') | null
    }
    /**
     * PublicRating
     * @description A rating as others see it. The rater is not shown.
     */
    PublicRating: {
      /** Comment */
      comment: string | null
      /**
       * Rated On
       * Format: date-time
       */
      rated_on: string
      /** Rating */
      rating: number
    }
    /** RatingCreate */
    RatingCreate: {
      /** Comment */
      comment?: string | null
      /**
       * Provider Id
       * Format: uuid
       */
      provider_id: string
      /** Rating */
      rating: number
    }
    /** RatingUpdate */
    RatingUpdate: {
      /** Comment */
      comment?: string | null
      /** Rating */
      rating: number
    }
    /** ReadMark */
    ReadMark: {
      /** Up To Seq */
      up_to_seq: number
    }
    /** RefreshRequest */
    RefreshRequest: {
      /** Refresh Token */
      refresh_token: string
    }
    /** ReportCreate */
    ReportCreate: {
      /** Note */
      note?: string | null
      /**
       * Reason
       * @enum {string}
       */
      reason: 'spam' | 'harassment' | 'inappropriate' | 'scam' | 'other'
    }
    /** ReportInfo */
    ReportInfo: {
      /** Code */
      code: string
      /** Description */
      description: string
      /** Filters */
      filters: string[]
      /** Name */
      name: string
      /** Title */
      title: string
    }
    /** ReportOut */
    ReportOut: {
      /**
       * Created At
       * Format: date-time
       */
      created_at: string
      /**
       * Id
       * Format: uuid
       */
      id: string
      /**
       * Reason
       * @enum {string}
       */
      reason: 'spam' | 'harassment' | 'inappropriate' | 'scam' | 'other'
    }
    /** ReportRunOut */
    ReportRunOut: {
      /** Error Message */
      error_message: string | null
      /** Finished At */
      finished_at: string | null
      /** Has Files */
      has_files: boolean
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Report Name */
      report_name: string
      /** Row Count */
      row_count: number | null
      /**
       * Started At
       * Format: date-time
       */
      started_at: string
      /** Status */
      status: string
      /**
       * Window From
       * Format: date-time
       */
      window_from: string
      /**
       * Window To
       * Format: date-time
       */
      window_to: string
    }
    /** ReportedMessage */
    ReportedMessage: {
      /** Body */
      body: string
      /**
       * Conversation Id
       * Format: uuid
       */
      conversation_id: string
      /**
       * Created At
       * Format: date-time
       */
      created_at: string
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Sender Name */
      sender_name: string | null
      /**
       * Sender Side
       * @enum {string}
       */
      sender_side: 'starter' | 'provider'
      /** Seq */
      seq: number
    }
    /**
     * ReportedMessages
     * @description A page of a reported conversation, oldest first; `has_more` says older messages exist
     *     (read them with `before_seq` set to the first `seq` of this page).
     */
    ReportedMessages: {
      /** Has More */
      has_more: boolean
      /** Items */
      items: components['schemas']['ReportedMessage'][]
    }
    /** ResetPasswordRequest */
    ResetPasswordRequest: {
      /**
       * New Password
       * Format: password
       */
      new_password: string
      /** Token */
      token: string
    }
    /**
     * RevealRequest
     * @description Why and how a work host asks for a mobile number. Both fields are hints for reports.
     */
    RevealRequest: {
      /**
       * Channel
       * @enum {string}
       */
      channel: 'dial' | 'show'
      /** Searched Skills */
      searched_skills?: string[]
      /**
       * Source
       * @enum {string}
       */
      source: 'search' | 'detail'
    }
    /** RevealedMobile */
    RevealedMobile: {
      /** Mobile Number */
      mobile_number: string
    }
    /** RevokedList */
    RevokedList: {
      /** Items */
      items: components['schemas']['RevokedRow'][]
      /** Total */
      total: number
    }
    /** RevokedRow */
    RevokedRow: {
      /** Full Name */
      full_name: string
      /**
       * Id
       * Format: uuid
       */
      id: string
      removed_from: components['schemas']['IdName'] | null
      /** Revoked At */
      revoked_at: string | null
      revoked_by: components['schemas']['NameRef'] | null
    }
    /**
     * RunRequest
     * @description Whole days in the report time zone, both included.
     */
    RunRequest: {
      /**
       * Date From
       * Format: date
       */
      date_from: string
      /**
       * Date To
       * Format: date
       */
      date_to: string
    }
    /** ScheduleOut */
    ScheduleOut: {
      /** Cron Expression */
      cron_expression: string
      /** Is Enabled */
      is_enabled: boolean
      /** Report Name */
      report_name: string
      /** Timezone */
      timezone: string
    }
    /** ScheduleUpdate */
    ScheduleUpdate: {
      /** Cron Expression */
      cron_expression: string
      /**
       * Is Enabled
       * @default true
       */
      is_enabled: boolean
      /** Timezone */
      timezone: string
    }
    /**
     * SearchResult
     * @description A provider in search results. Never contains email or mobile number.
     */
    SearchResult: {
      /** Average Rating */
      average_rating: number | null
      church: components['schemas']['IdName']
      /** Full Name */
      full_name: string | null
      home_group: components['schemas']['IdName']
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Is Rate Negotiable */
      is_rate_negotiable: boolean
      /** Languages */
      languages: string[]
      /** Nationality */
      nationality: string | null
      /** Primary Language */
      primary_language: string | null
      /** Rate Currency */
      rate_currency: string | null
      /** Rate Per Hour */
      rate_per_hour: number | null
      /** Rating Count */
      rating_count: number
      /** Skills */
      skills: components['schemas']['SearchSkill'][]
      /** Timings */
      timings: string[]
      /** Whatsapp Availability */
      whatsapp_availability: boolean
    }
    /** SearchSkill */
    SearchSkill: {
      /** Level */
      level?: string | null
      /** Name */
      name: string
    }
    /** SendMessage */
    SendMessage: {
      /** Body */
      body: string
      /**
       * Client Message Id
       * Format: uuid
       */
      client_message_id: string
    }
    /** SettingsUpdate */
    SettingsUpdate: {
      /** Blocked */
      blocked?: boolean | null
      /** Muted */
      muted?: boolean | null
    }
    /** SetupCodeRequest */
    SetupCodeRequest: {
      /** Code */
      code: string
    }
    /** SetupOwnerDetails */
    SetupOwnerDetails: {
      /**
       * Email
       * Format: email
       */
      email: string
      /** Mobile Number */
      mobile_number: string
      /** Name */
      name: string
      /**
       * Password
       * Format: password
       */
      password: string
    }
    /**
     * SetupPerson
     * @description Someone named in the initial config, with the placeholder details from the file.
     */
    SetupPerson: {
      /** Email */
      email: string
      /** Home Group */
      home_group: string
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Leads */
      leads: string | null
      /** Mobile Number */
      mobile_number: string
      /** Name */
      name: string
      /**
       * Role
       * @enum {string}
       */
      role: 'owner' | 'verifier' | 'host'
    }
    /** SetupPersonDetails */
    SetupPersonDetails: {
      /**
       * Email
       * Format: email
       */
      email: string
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Mobile Number */
      mobile_number: string
      /** Name */
      name: string
    }
    /** SetupRequest */
    SetupRequest: {
      /** Code */
      code: string
      owner: components['schemas']['SetupOwnerDetails']
      /** People */
      people: components['schemas']['SetupPersonDetails'][]
      /**
       * Provider Conditions
       * @default []
       */
      provider_conditions: string[]
      /** Searcher Conditions */
      searcher_conditions: string[]
    }
    /** SetupView */
    SetupView: {
      /** Church */
      church: string
      /** People */
      people: components['schemas']['SetupPerson'][]
      /** Provider Conditions */
      provider_conditions: string[]
      /** Searcher Conditions */
      searcher_conditions: string[]
    }
    /** SignupRequest */
    SignupRequest: {
      /** Church Id */
      church_id?: string | null
      /**
       * Email
       * Format: email
       */
      email: string
      /** Full Name */
      full_name: string
      /** Home Group Id */
      home_group_id?: string | null
      home_offer?: components['schemas']['HomeOfferIn'] | null
      /** Introduction */
      introduction?: string | null
      /** Invitation Token */
      invitation_token?: string | null
      /** Mobile Number */
      mobile_number: string
      /**
       * Password
       * Format: password
       */
      password: string
      /** Placement Area */
      placement_area?: string | null
      /**
       * Requested Status
       * @enum {string}
       */
      requested_status: 'searcher' | 'provider'
    }
    /** SignupResponse */
    SignupResponse: {
      /**
       * Id
       * Format: uuid
       */
      id: string
      /**
       * Status
       * @default pending
       * @constant
       */
      status: 'pending'
    }
    /**
     * SkillApproval
     * @description The name to add the skill under, if the OWNER corrects it; else the suggested one.
     */
    SkillApproval: {
      /** Label Name */
      label_name?: string | null
    }
    /**
     * SkillSuggestionIn
     * @description A skill the provider cannot find in the list (decision D-63).
     */
    SkillSuggestionIn: {
      /** Name */
      name: string
    }
    /** SkillSuggestionOut */
    SkillSuggestionOut: {
      /**
       * Created At
       * Format: date-time
       */
      created_at: string
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Name */
      name: string
    }
    /**
     * SkillSuggestionWaiting
     * @description A suggestion as the OWNER sees it: who made it, and in which church.
     */
    SkillSuggestionWaiting: {
      church: components['schemas']['IdName']
      /**
       * Created At
       * Format: date-time
       */
      created_at: string
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Name */
      name: string
      person: components['schemas']['IdName']
    }
    /** StartConversation */
    StartConversation: {
      /**
       * Provider Id
       * Format: uuid
       */
      provider_id: string
    }
    /**
     * StatusRequest
     * @description Revoke (`to` is `revoked`) or reinstate (a revoked person, `to` the new status and the
     *     home group they are placed in).
     */
    StatusRequest: {
      /** Group Successor Id */
      group_successor_id?: string | null
      /** Home Group Id */
      home_group_id?: string | null
      /** Successor Id */
      successor_id?: string | null
      /**
       * To
       * @enum {string}
       */
      to: 'revoked' | 'searcher' | 'provider'
    }
    /** StatusResult */
    StatusResult: {
      /** Flagged For Recheck */
      flagged_for_recheck: boolean
      /** Home Group Id */
      home_group_id: string | null
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Status */
      status: string
    }
    /**
     * StepDownAppoint
     * @description The ADMIN (or the OWNER) appoints the successor: a member of the group, or a member of
     *     another group of the church who moves in to lead it.
     */
    StepDownAppoint: {
      /**
       * Former Leader Status
       * @default provider
       * @enum {string}
       */
      former_leader_status: 'provider' | 'searcher'
      /**
       * Successor Id
       * Format: uuid
       */
      successor_id: string
    }
    /**
     * StepDownAsk
     * @description A VERIFIER asks the ADMIN of their church to appoint who leads their group from now on.
     */
    StepDownAsk: {
      /** Reason */
      reason?: string | null
    }
    /**
     * StepDownCurrent
     * @description The leader's open request, if there is one.
     */
    StepDownCurrent: {
      request: components['schemas']['StepDownOut'] | null
    }
    /**
     * StepDownList
     * @description The open requests the ADMIN (or the OWNER) decides, oldest first.
     */
    StepDownList: {
      /** Items */
      items: components['schemas']['StepDownOut'][]
    }
    /** StepDownOut */
    StepDownOut: {
      church: components['schemas']['IdName']
      /**
       * Created At
       * Format: date-time
       */
      created_at: string
      group: components['schemas']['IdName']
      /**
       * Id
       * Format: uuid
       */
      id: string
      leader: components['schemas']['IdName']
      /** Reason */
      reason: string | null
    }
    /** Terminology */
    Terminology: {
      /** Profile */
      profile: string
      /** Terms */
      terms: {
        [key: string]: string
      }
    }
    /**
     * TimeWindow
     * @description When a home is free on its days, such as 18:00 to 22:00: wider than a meeting, which its
     *     group's leader chooses inside it.
     */
    TimeWindow: {
      /**
       * Ends
       * Format: time
       * @description Until when, after it starts, the same day
       */
      ends: string
      /**
       * Starts
       * Format: time
       * @description From when, 24-hour clock, such as 18:00
       */
      starts: string
    }
    /** ToDo */
    ToDo: {
      /** Admin */
      admin: number
      /** Leader */
      leader: number
      /** Owner */
      owner: number
    }
    /** TokenResponse */
    TokenResponse: {
      /** Access Token */
      access_token: string
      /** Expires In */
      expires_in: number
      /** Refresh Token */
      refresh_token: string
      /**
       * Token Type
       * @default bearer
       * @constant
       */
      token_type: 'bearer' // secret-scan:allow (a field type)
    }
    /** UnavailabilityIn */
    UnavailabilityIn: {
      /**
       * Unavailable From
       * Format: date-time
       */
      unavailable_from: string
      /**
       * Unavailable To
       * Format: date-time
       */
      unavailable_to: string
    }
    /** UnavailabilityOut */
    UnavailabilityOut: {
      /**
       * Id
       * Format: uuid
       */
      id: string
      /**
       * Unavailable From
       * Format: date-time
       */
      unavailable_from: string
      /**
       * Unavailable To
       * Format: date-time
       */
      unavailable_to: string
    }
    /** UnreadOut */
    UnreadOut: {
      /** Total */
      total: number
    }
    /** ValidationError */
    ValidationError: {
      /** Context */
      ctx?: Record<string, never>
      /** Input */
      input?: unknown
      /** Location */
      loc: (string | number)[]
      /** Message */
      msg: string
      /** Error Type */
      type: string
    }
    /** VerificationConditionList */
    VerificationConditionList: {
      /** Items */
      items: components['schemas']['VerificationConditionOut'][]
    }
    /** VerificationConditionOut */
    VerificationConditionOut: {
      /**
       * Applies To
       * @enum {string}
       */
      applies_to: 'searcher' | 'provider'
      /** Position */
      position: number
      /** Wording */
      wording: string
    }
    /**
     * VolunteerBoard
     * @description The open offers of a church, for its ADMIN to pair.
     */
    VolunteerBoard: {
      /**
       * Groups
       * @default []
       */
      groups: components['schemas']['GroupPin'][]
      /** Homes */
      homes: components['schemas']['HomeWithLeaders'][]
      /** Leaders */
      leaders: components['schemas']['LeaderOfferOut'][]
    }
    /** VouchCreated */
    VouchCreated: {
      /**
       * Id
       * Format: uuid
       */
      id: string
    }
    /** VouchGiven */
    VouchGiven: {
      /** Applicant Name */
      applicant_name: string
      /** Applicant Status */
      applicant_status: string
      /** Can Withdraw */
      can_withdraw: boolean
      /**
       * Created At
       * Format: date-time
       */
      created_at: string
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Requested Status */
      requested_status: string | null
      /** Withdrawn */
      withdrawn: boolean
    }
    /** VouchGivenList */
    VouchGivenList: {
      /** Items */
      items: components['schemas']['VouchGiven'][]
    }
    /**
     * VouchLinkCurrent
     * @description The applicant's one vouch link; they share `FRONTEND_BASE_URL/vouch/<token>`.
     */
    VouchLinkCurrent: {
      /** Token */
      token: string
    }
    /**
     * VouchLinkInfo
     * @description What the person opening a vouch link sees: who asks and what for, never a number.
     */
    VouchLinkInfo: {
      /** Already Vouched */
      already_vouched: boolean
      /** Applicant Name */
      applicant_name: string
      /** Church Name */
      church_name: string
      /** Home Group Name */
      home_group_name: string | null
      /**
       * Requested Status
       * @enum {string}
       */
      requested_status: 'searcher' | 'provider'
    }
    /** VouchLinkToken */
    VouchLinkToken: {
      /** Token */
      token: string
    }
    /** VouchReceived */
    VouchReceived: {
      /** Church Name */
      church_name: string
      /**
       * Created At
       * Format: date-time
       */
      created_at: string
      /**
       * Id
       * Format: uuid
       */
      id: string
      /** Live */
      live: boolean
      /** Voucher Name */
      voucher_name: string
    }
    /** VouchReceivedList */
    VouchReceivedList: {
      /** Items */
      items: components['schemas']['VouchReceived'][]
    }
    /** Voucher */
    Voucher: {
      /** Church Name */
      church_name: string
      /** Live */
      live: boolean
      /** Name */
      name: string
    }
  }
  responses: never
  parameters: never
  requestBodies: never
  headers: never
  pathItems: never
}
export type $defs = Record<string, never>
export interface operations {
  open_requests_api_v1_admin_handover_get: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['AdminHandoverList']
        }
      }
    }
  }
  ask_api_v1_admin_handover_post: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['AdminHandoverAsk']
      }
    }
    responses: {
      /** @description Successful Response */
      201: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['AdminHandoverOut']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  mine_api_v1_admin_handover_mine_get: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['AdminHandoverCurrent']
        }
      }
    }
  }
  accept_api_v1_admin_handover__request_id__accept_post: {
    parameters: {
      query?: never
      header?: never
      path: {
        request_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      204: {
        headers: {
          [name: string]: unknown
        }
        content?: never
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  decline_api_v1_admin_handover__request_id__decline_post: {
    parameters: {
      query?: never
      header?: never
      path: {
        request_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      204: {
        headers: {
          [name: string]: unknown
        }
        content?: never
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  withdraw_api_v1_admin_handover__request_id__withdraw_post: {
    parameters: {
      query?: never
      header?: never
      path: {
        request_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      204: {
        headers: {
          [name: string]: unknown
        }
        content?: never
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  accept_api_v1_admin_invitations_accept_post: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['AdminInvitationAccept']
      }
    }
    responses: {
      /** @description Successful Response */
      201: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['AdminAccepted']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  lookup_api_v1_admin_invitations_lookup_post: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['AdminInvitationLookup']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['AdminInvitationInfo']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  app_config_api_v1_app_config_get: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['AppConfig']
        }
      }
    }
  }
  list_downloads_api_v1_app_downloads_get: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['DownloadList']
        }
      }
    }
  }
  download_android_api_v1_app_downloads_android__version__get: {
    parameters: {
      query?: never
      header?: never
      path: {
        version: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content?: never
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  forgot_password_api_v1_auth_forgot_password_post: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['ForgotPasswordRequest']
      }
    }
    responses: {
      /** @description Successful Response */
      202: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': {
            [key: string]: string
          }
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  login_api_v1_auth_login_post: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['LoginRequest']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['TokenResponse']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  logout_api_v1_auth_logout_post: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['RefreshRequest']
      }
    }
    responses: {
      /** @description Successful Response */
      204: {
        headers: {
          [name: string]: unknown
        }
        content?: never
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  refresh_api_v1_auth_refresh_post: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['RefreshRequest']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['TokenResponse']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  reset_password_api_v1_auth_reset_password_post: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['ResetPasswordRequest']
      }
    }
    responses: {
      /** @description Successful Response */
      204: {
        headers: {
          [name: string]: unknown
        }
        content?: never
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  signup_api_v1_auth_signup_post: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['SignupRequest']
      }
    }
    responses: {
      /** @description Successful Response */
      201: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['SignupResponse']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  conversations_api_v1_chat_conversations_get: {
    parameters: {
      query?: {
        page?: number
        page_size?: number
      }
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['Page_ConversationOut_']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  start_api_v1_chat_conversations_post: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['StartConversation']
      }
    }
    responses: {
      /** @description The conversation that exists */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['ConversationOut']
        }
      }
      /** @description Successful Response */
      201: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['ConversationOut']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  conversation_api_v1_chat_conversations__conversation_id__get: {
    parameters: {
      query?: never
      header?: never
      path: {
        conversation_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['ConversationOut']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  messages_api_v1_chat_conversations__conversation_id__messages_get: {
    parameters: {
      query?: {
        before_seq?: number | null
        limit?: number
      }
      header?: never
      path: {
        conversation_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['MessageOut'][]
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  send_api_v1_chat_conversations__conversation_id__messages_post: {
    parameters: {
      query?: never
      header?: never
      path: {
        conversation_id: string
      }
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['SendMessage']
      }
    }
    responses: {
      /** @description The message stored by an earlier try */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['MessageOut']
        }
      }
      /** @description Successful Response */
      201: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['MessageOut']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  read_api_v1_chat_conversations__conversation_id__read_post: {
    parameters: {
      query?: never
      header?: never
      path: {
        conversation_id: string
      }
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['ReadMark']
      }
    }
    responses: {
      /** @description Successful Response */
      204: {
        headers: {
          [name: string]: unknown
        }
        content?: never
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  report_api_v1_chat_conversations__conversation_id__report_post: {
    parameters: {
      query?: never
      header?: never
      path: {
        conversation_id: string
      }
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['ReportCreate']
      }
    }
    responses: {
      /** @description The report this person already has open */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['ReportOut']
        }
      }
      /** @description Successful Response */
      201: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['ReportOut']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  settings_update_api_v1_chat_conversations__conversation_id__settings_put: {
    parameters: {
      query?: never
      header?: never
      path: {
        conversation_id: string
      }
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['SettingsUpdate']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['ConversationOut']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  register_device_api_v1_chat_devices_post: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['DeviceRegister']
      }
    }
    responses: {
      /** @description The address was already known */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['DeviceOut']
        }
      }
      /** @description Successful Response */
      201: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['DeviceOut']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  forget_device_api_v1_chat_devices__device_id__delete: {
    parameters: {
      query?: never
      header?: never
      path: {
        device_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      204: {
        headers: {
          [name: string]: unknown
        }
        content?: never
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  unread_api_v1_chat_unread_get: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['UnreadOut']
        }
      }
    }
  }
  list_churches_api_v1_churches_get: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['ChurchList']
        }
      }
    }
  }
  change_admin_api_v1_churches__church_id__admin_put: {
    parameters: {
      query?: never
      header?: never
      path: {
        church_id: string
      }
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['AdminChange']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['AdminChanged']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  list_home_groups_api_v1_churches__church_id__home_groups_get: {
    parameters: {
      query?: never
      header?: never
      path: {
        church_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HomeGroupList']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  at_api_v1_communities_at_get: {
    parameters: {
      query: {
        lat: number
        lng: number
      }
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['CommunityAt']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  outlines_of_api_v1_communities_outlines_get: {
    parameters: {
      query: {
        name: string[]
      }
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['CommunityOutlines']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  get_me_api_v1_freelancers_me_get: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['FreelancerMe']
        }
      }
    }
  }
  update_me_api_v1_freelancers_me_put: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['FreelancerUpdate']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['FreelancerMe']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  replace_labels_api_v1_freelancers_me_labels_put: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['LabelsUpdate']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['FreelancerLabelOut'][]
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  my_skill_suggestions_api_v1_freelancers_me_skill_suggestions_get: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['SkillSuggestionOut'][]
        }
      }
    }
  }
  suggest_skill_api_v1_freelancers_me_skill_suggestions_post: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['SkillSuggestionIn']
      }
    }
    responses: {
      /** @description Successful Response */
      201: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['SkillSuggestionOut']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  withdraw_skill_suggestion_api_v1_freelancers_me_skill_suggestions__suggestion_id__delete: {
    parameters: {
      query?: never
      header?: never
      path: {
        suggestion_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      204: {
        headers: {
          [name: string]: unknown
        }
        content?: never
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  list_unavailability_api_v1_freelancers_me_unavailability_get: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['UnavailabilityOut'][]
        }
      }
    }
  }
  add_unavailability_api_v1_freelancers_me_unavailability_post: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['UnavailabilityIn']
      }
    }
    responses: {
      /** @description Successful Response */
      201: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['UnavailabilityOut']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  update_unavailability_api_v1_freelancers_me_unavailability__period_id__put: {
    parameters: {
      query?: never
      header?: never
      path: {
        period_id: string
      }
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['UnavailabilityIn']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['UnavailabilityOut']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  delete_unavailability_api_v1_freelancers_me_unavailability__period_id__delete: {
    parameters: {
      query?: never
      header?: never
      path: {
        period_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      204: {
        headers: {
          [name: string]: unknown
        }
        content?: never
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  public_profile_api_v1_freelancers__freelancer_id__get: {
    parameters: {
      query?: never
      header?: never
      path: {
        freelancer_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['FreelancerPublic']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  freelancer_ratings_api_v1_freelancers__freelancer_id__ratings_get: {
    parameters: {
      query?: {
        page?: number
        page_size?: number
      }
      header?: never
      path: {
        freelancer_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['Page_PublicRating_']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  reveal_mobile_api_v1_freelancers__freelancer_id__reveal_mobile_post: {
    parameters: {
      query?: never
      header?: never
      path: {
        freelancer_id: string
      }
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['RevealRequest']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['RevealedMobile']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  lookup_group_invitation_api_v1_group_invitations_lookup_post: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['GroupInvitationLookup']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['GroupInvitationInfo']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  change_area_api_v1_home_groups__group_id__area_put: {
    parameters: {
      query?: never
      header?: never
      path: {
        group_id: string
      }
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['AreaChange']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['GroupLocation']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  change_capacity_api_v1_home_groups__group_id__capacity_put: {
    parameters: {
      query?: never
      header?: never
      path: {
        group_id: string
      }
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['CapacityChange']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['GroupLocation']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  close_group_api_v1_home_groups__group_id__close_post: {
    parameters: {
      query?: never
      header?: never
      path: {
        group_id: string
      }
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['GroupClose']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['GroupClosed']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  change_leader_api_v1_home_groups__group_id__leader_put: {
    parameters: {
      query?: never
      header?: never
      path: {
        group_id: string
      }
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['LeaderChange']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['LeaderChanged']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  read_location_api_v1_home_groups__group_id__location_get: {
    parameters: {
      query?: never
      header?: never
      path: {
        group_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['GroupLocation']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  change_location_api_v1_home_groups__group_id__location_put: {
    parameters: {
      query?: never
      header?: never
      path: {
        group_id: string
      }
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['LocationChange']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['GroupLocation']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  change_meeting_api_v1_home_groups__group_id__meeting_put: {
    parameters: {
      query?: never
      header?: never
      path: {
        group_id: string
      }
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['Meeting']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['GroupLocation']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  change_pin_api_v1_home_groups__group_id__pin_put: {
    parameters: {
      query?: never
      header?: never
      path: {
        group_id: string
      }
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['PinChange']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['GroupLocation']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  list_labels_api_v1_labels_get: {
    parameters: {
      query?: {
        type?: ('skill' | 'language' | 'timing' | 'skill_level') | null
        include_inactive?: boolean
      }
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['LabelOut'][]
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  create_label_api_v1_labels_post: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['LabelCreate']
      }
    }
    responses: {
      /** @description Successful Response */
      201: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['LabelOut']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  list_suggestions_api_v1_labels_suggestions_get: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['SkillSuggestionWaiting'][]
        }
      }
    }
  }
  approve_suggestion_api_v1_labels_suggestions__suggestion_id__approve_post: {
    parameters: {
      query?: never
      header?: never
      path: {
        suggestion_id: string
      }
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['SkillApproval']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['LabelOut']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  decline_suggestion_api_v1_labels_suggestions__suggestion_id__decline_post: {
    parameters: {
      query?: never
      header?: never
      path: {
        suggestion_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      204: {
        headers: {
          [name: string]: unknown
        }
        content?: never
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  update_label_api_v1_labels__label_id__patch: {
    parameters: {
      query?: never
      header?: never
      path: {
        label_id: string
      }
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['LabelUpdate']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['LabelOut']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  me_api_v1_me_get: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['PersonMeResponse']
        }
      }
    }
  }
  update_me_api_v1_me_put: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['PersonUpdate']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['PersonMeResponse']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  close_me_api_v1_me_delete: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['CloseAccountRequest']
      }
    }
    responses: {
      /** @description Successful Response */
      204: {
        headers: {
          [name: string]: unknown
        }
        content?: never
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  update_application_api_v1_me_application_put: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['ApplicationUpdate']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['PersonMeResponse']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  apply_provider_api_v1_me_apply_provider_post: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['PersonMeResponse']
        }
      }
    }
  }
  my_feedback_api_v1_me_feedback_get: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['FeedbackOut'][]
        }
      }
    }
  }
  send_feedback_api_v1_me_feedback_post: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['FeedbackIn']
      }
    }
    responses: {
      /** @description Successful Response */
      201: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['FeedbackOut']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  add_home_api_v1_me_home_offers_post: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['HomeOfferIn']
      }
    }
    responses: {
      /** @description Successful Response */
      201: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HomeOfferOut']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  change_home_api_v1_me_home_offers__offer_id__put: {
    parameters: {
      query?: never
      header?: never
      path: {
        offer_id: string
      }
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['HomeOfferIn']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HomeOfferOut']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  withdraw_home_api_v1_me_home_offers__offer_id__delete: {
    parameters: {
      query?: never
      header?: never
      path: {
        offer_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      204: {
        headers: {
          [name: string]: unknown
        }
        content?: never
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  offer_to_lead_api_v1_me_leader_offer_put: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['LeaderOfferIn']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['LeaderOfferOut']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  withdraw_leader_offer_api_v1_me_leader_offer_delete: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      204: {
        headers: {
          [name: string]: unknown
        }
        content?: never
      }
    }
  }
  list_notifications_api_v1_me_notifications_get: {
    parameters: {
      query?: {
        limit?: number
        offset?: number
        unread?: boolean
      }
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['NotificationList']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  read_all_notifications_api_v1_me_notifications_read_all_post: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      204: {
        headers: {
          [name: string]: unknown
        }
        content?: never
      }
    }
  }
  read_notification_api_v1_me_notifications__notification_id__read_post: {
    parameters: {
      query?: never
      header?: never
      path: {
        notification_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      204: {
        headers: {
          [name: string]: unknown
        }
        content?: never
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  to_do_api_v1_me_to_do_get: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['ToDo']
        }
      }
    }
  }
  mine_api_v1_me_volunteering_get: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['MyVolunteering']
        }
      }
    }
  }
  vouch_link_api_v1_me_vouch_link_get: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['VouchLinkCurrent']
        }
      }
    }
  }
  vouches_received_api_v1_me_vouches_get: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['VouchReceivedList']
        }
      }
    }
  }
  vouches_given_api_v1_me_vouches_given_get: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['VouchGivenList']
        }
      }
    }
  }
  list_moves_api_v1_move_requests_get: {
    parameters: {
      query?: {
        limit?: number
        offset?: number
      }
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['MoveRequestList']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  ask_api_v1_move_requests_post: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['MoveRequestCreate']
      }
    }
    responses: {
      /** @description Successful Response */
      201: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['MoveRequestOut']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  agree_api_v1_move_requests__request_id__agree_post: {
    parameters: {
      query?: never
      header?: never
      path: {
        request_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['MoveRequestOut']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  cancel_api_v1_move_requests__request_id__cancel_post: {
    parameters: {
      query?: never
      header?: never
      path: {
        request_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['MoveRequestOut']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  list_reports_api_v1_owner_chat_reports_get: {
    parameters: {
      query?: {
        handled?: boolean | null
        page?: number
        page_size?: number
      }
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['Page_AdminReportOut_']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  handle_api_v1_owner_chat_reports__report_id__handle_post: {
    parameters: {
      query?: never
      header?: never
      path: {
        report_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      204: {
        headers: {
          [name: string]: unknown
        }
        content?: never
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  read_messages_api_v1_owner_chat_reports__report_id__messages_get: {
    parameters: {
      query?: {
        before_seq?: number | null
        limit?: number
      }
      header?: never
      path: {
        report_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['ReportedMessages']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  list_churches_api_v1_owner_churches_get: {
    parameters: {
      query?: {
        limit?: number
        offset?: number
      }
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['ChurchListOwner']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  invite_admin_api_v1_owner_churches_post: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['ChurchInvite']
      }
    }
    responses: {
      /** @description Successful Response */
      201: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['ChurchInvitationCreated']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  list_invitations_api_v1_owner_churches_invitations_get: {
    parameters: {
      query?: {
        limit?: number
        offset?: number
      }
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['ChurchInvitationList']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  cancel_invitation_api_v1_owner_churches_invitations__invitation_id__delete: {
    parameters: {
      query?: never
      header?: never
      path: {
        invitation_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      204: {
        headers: {
          [name: string]: unknown
        }
        content?: never
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  close_church_api_v1_owner_churches__church_id__close_post: {
    parameters: {
      query?: never
      header?: never
      path: {
        church_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['ChurchClosed']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  contact_views_list_api_v1_owner_contact_views_get: {
    parameters: {
      query?: {
        limit?: number
        offset?: number
        viewer_id?: string | null
        person_id?: string | null
      }
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['ContactViewList']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  feedback_list_api_v1_owner_feedback_get: {
    parameters: {
      query?: {
        status?: ('new' | 'planned' | 'done' | 'wont') | null
        limit?: number
        offset?: number
      }
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['FeedbackList']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  mark_feedback_api_v1_owner_feedback__feedback_id__patch: {
    parameters: {
      query?: never
      header?: never
      path: {
        feedback_id: string
      }
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['FeedbackStatusIn']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['FeedbackOut']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  current_handover_api_v1_owner_handover_get: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HandoverCurrent']
        }
      }
    }
  }
  propose_handover_api_v1_owner_handover_post: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['HandoverPropose']
      }
    }
    responses: {
      /** @description Successful Response */
      201: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HandoverOut']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  accept_handover_api_v1_owner_handover__request_id__accept_post: {
    parameters: {
      query?: never
      header?: never
      path: {
        request_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HandoverAccepted']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  cancel_handover_api_v1_owner_handover__request_id__cancel_post: {
    parameters: {
      query?: never
      header?: never
      path: {
        request_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      204: {
        headers: {
          [name: string]: unknown
        }
        content?: never
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  list_waiting_api_v1_placements_get: {
    parameters: {
      query?: {
        limit?: number
        offset?: number
      }
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['PlacementList']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  take_api_v1_placements__person_id__take_post: {
    parameters: {
      query?: never
      header?: never
      path: {
        person_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['Placed']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  find_api_v1_places_find_get: {
    parameters: {
      query: {
        q: string
      }
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['Pin'] | null
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  create_rating_api_v1_ratings_post: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['RatingCreate']
      }
    }
    responses: {
      /** @description Successful Response */
      201: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['GivenRating']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  update_rating_api_v1_ratings__rating_id__put: {
    parameters: {
      query?: never
      header?: never
      path: {
        rating_id: string
      }
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['RatingUpdate']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['GivenRating']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  list_reports_api_v1_reports_get: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['ReportInfo'][]
        }
      }
    }
  }
  list_runs_api_v1_reports_runs_get: {
    parameters: {
      query?: {
        report_name?: string | null
        status?: ('running' | 'succeeded' | 'failed') | null
        page?: number
        page_size?: number
      }
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['Page_ReportRunOut_']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  download_run_api_v1_reports_runs__run_id__download_get: {
    parameters: {
      query?: {
        format?: 'csv' | 'html'
      }
      header?: never
      path: {
        run_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': unknown
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  list_schedules_api_v1_reports_schedules_get: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['ScheduleOut'][]
        }
      }
    }
  }
  update_schedule_api_v1_reports_schedules__report_name__put: {
    parameters: {
      query?: never
      header?: never
      path: {
        report_name: string
      }
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['ScheduleUpdate']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['ScheduleOut']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  run_on_demand_api_v1_reports__name__get: {
    parameters: {
      query?: {
        from?: string | null
        to?: string | null
        format?: 'json' | 'csv'
        status?:
          ('revoked' | 'pending' | 'searcher' | 'provider' | 'verifier' | 'admin' | 'owner') | null
        skill?: string | null
        currency?: string | null
        min_ratings?: number
        church_id?: string | null
      }
      header?: never
      path: {
        name: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': unknown
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  run_and_store_api_v1_reports__name__run_post: {
    parameters: {
      query?: never
      header?: never
      path: {
        name: string
      }
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['RunRequest']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['ReportRunOut']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  search_api_v1_search_freelancers_get: {
    parameters: {
      query?: {
        skill?: string[] | null
        skill_match?: 'any' | 'all'
        skill_level?: string | null
        language?: string[] | null
        timing?: string[] | null
        max_rate?: number | string | null
        currency?: string | null
        negotiable?: boolean
        available_from?: string | null
        available_to?: string | null
        church_id?: string | null
        home_group_id?: string | null
        min_rating?: number | null
        name?: string | null
        sort?: 'rating' | 'rate' | 'newest'
        page?: number
        page_size?: number
      }
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['Page_SearchResult_']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  complete_api_v1_setup_complete_post: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['SetupRequest']
      }
    }
    responses: {
      /** @description Successful Response */
      204: {
        headers: {
          [name: string]: unknown
        }
        content?: never
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  lookup_api_v1_setup_lookup_post: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['SetupCodeRequest']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['SetupView']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  open_requests_api_v1_step_down_requests_get: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['StepDownList']
        }
      }
    }
  }
  ask_api_v1_step_down_requests_post: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['StepDownAsk']
      }
    }
    responses: {
      /** @description Successful Response */
      201: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['StepDownOut']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  mine_api_v1_step_down_requests_mine_get: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['StepDownCurrent']
        }
      }
    }
  }
  appoint_api_v1_step_down_requests__request_id__appoint_post: {
    parameters: {
      query?: never
      header?: never
      path: {
        request_id: string
      }
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['StepDownAppoint']
      }
    }
    responses: {
      /** @description Successful Response */
      204: {
        headers: {
          [name: string]: unknown
        }
        content?: never
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  decline_api_v1_step_down_requests__request_id__decline_post: {
    parameters: {
      query?: never
      header?: never
      path: {
        request_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      204: {
        headers: {
          [name: string]: unknown
        }
        content?: never
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  withdraw_api_v1_step_down_requests__request_id__withdraw_post: {
    parameters: {
      query?: never
      header?: never
      path: {
        request_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      204: {
        headers: {
          [name: string]: unknown
        }
        content?: never
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  conditions_api_v1_trust_model_conditions_get: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['VerificationConditionList']
        }
      }
    }
  }
  applicants_api_v1_verifier_applicants_get: {
    parameters: {
      query?: {
        limit?: number
        offset?: number
        home_group_id?: string | null
      }
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['ApplicantList']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  conditions_api_v1_verifier_conditions_get: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['VerificationConditionList']
        }
      }
    }
  }
  flagged_api_v1_verifier_flagged_get: {
    parameters: {
      query?: {
        limit?: number
        offset?: number
        home_group_id?: string | null
      }
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['FlaggedList']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  list_group_invitations_api_v1_verifier_group_invitations_get: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['GroupInvitationList']
        }
      }
    }
  }
  create_group_invitation_api_v1_verifier_group_invitations_post: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      201: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['GroupInvitationCreated']
        }
      }
    }
  }
  revoke_group_invitation_api_v1_verifier_group_invitations__invitation_id__delete: {
    parameters: {
      query?: never
      header?: never
      path: {
        invitation_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      204: {
        headers: {
          [name: string]: unknown
        }
        content?: never
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  members_api_v1_verifier_members_get: {
    parameters: {
      query?: {
        limit?: number
        offset?: number
        status?: ('searcher' | 'provider' | 'verifier' | 'admin' | 'owner') | null
        home_group_id?: string | null
        church_id?: string | null
        name?: string | null
      }
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['MemberList']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  person_api_v1_verifier_people__person_id__get: {
    parameters: {
      query?: never
      header?: never
      path: {
        person_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['PersonDetail']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  admit_api_v1_verifier_people__person_id__admit_post: {
    parameters: {
      query?: never
      header?: never
      path: {
        person_id: string
      }
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['AdmitRequest']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['AdmitResult']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  confirm_christian_api_v1_verifier_people__person_id__christian_post: {
    parameters: {
      query?: never
      header?: never
      path: {
        person_id: string
      }
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['ChristianRequest']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['AdmitResult']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  decline_api_v1_verifier_people__person_id__decline_post: {
    parameters: {
      query?: never
      header?: never
      path: {
        person_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      204: {
        headers: {
          [name: string]: unknown
        }
        content?: never
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  move_api_v1_verifier_people__person_id__move_post: {
    parameters: {
      query?: never
      header?: never
      path: {
        person_id: string
      }
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['DirectMove']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['Moved']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  reconfirm_api_v1_verifier_people__person_id__reconfirm_post: {
    parameters: {
      query?: never
      header?: never
      path: {
        person_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['StatusResult']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  set_status_api_v1_verifier_people__person_id__status_put: {
    parameters: {
      query?: never
      header?: never
      path: {
        person_id: string
      }
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['StatusRequest']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['StatusResult']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  revoked_api_v1_verifier_revoked_get: {
    parameters: {
      query?: {
        limit?: number
        offset?: number
        home_group_id?: string | null
      }
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['RevokedList']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  board_api_v1_volunteers_get: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['VolunteerBoard']
        }
      }
    }
  }
  pair_api_v1_volunteers_pair_post: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['Pairing']
      }
    }
    responses: {
      /** @description Successful Response */
      201: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['Paired']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  lookup_vouch_link_api_v1_vouch_links_lookup_post: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['VouchLinkToken']
      }
    }
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['VouchLinkInfo']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  vouch_through_link_api_v1_vouch_links_vouch_post: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody: {
      content: {
        'application/json': components['schemas']['VouchLinkToken']
      }
    }
    responses: {
      /** @description Successful Response */
      201: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['VouchCreated']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  withdraw_vouch_api_v1_vouches__vouch_id__delete: {
    parameters: {
      query?: never
      header?: never
      path: {
        vouch_id: string
      }
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      204: {
        headers: {
          [name: string]: unknown
        }
        content?: never
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  my_ratings_api_v1_workhosts_me_ratings_get: {
    parameters: {
      query?: {
        page?: number
        page_size?: number
      }
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['Page_GivenRating_']
        }
      }
      /** @description Validation Error */
      422: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': components['schemas']['HTTPValidationError']
        }
      }
    }
  }
  health_health_get: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': {
            [key: string]: string
          }
        }
      }
    }
  }
  ready_health_ready_get: {
    parameters: {
      query?: never
      header?: never
      path?: never
      cookie?: never
    }
    requestBody?: never
    responses: {
      /** @description Successful Response */
      200: {
        headers: {
          [name: string]: unknown
        }
        content: {
          'application/json': {
            [key: string]: string
          }
        }
      }
    }
  }
}
