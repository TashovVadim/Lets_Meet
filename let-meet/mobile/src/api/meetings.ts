/**
 * Meetings API: list for the current user.
 */

import { api } from "./client";

export type MeetingStatus = "voting" | "scheduled" | "past" | "cancelled";

export type UserBrief = {
  id: number;
  name: string;
  avatar_color: string;
  avatar_url: string | null;
};

export type MeetingShort = {
  id: number;
  title: string;
  status: MeetingStatus;
  participants_count: number;
  votes_count: number;
  votes_total: number;
  selected_place_name: string | null;
  selected_time: string | null;
  participants: UserBrief[];
};

export type MeetingsScope = "upcoming" | "past";

export type PlaceOption = {
  id: number;
  name: string;
  category: string | null;
  photo_url: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  proposed_by: number | null;
  vote_count: number;
  voted_by_me: boolean;
};

export type TimeOption = {
  id: number;
  start_at: string;
  proposed_by: number | null;
  vote_count: number;
  voted_by_me: boolean;
};

export type ParticipantRole = "organizer" | "member";
export type InviteStatus = "pending" | "accepted" | "declined";

export type Participant = {
  id: number;
  user: UserBrief;
  role: ParticipantRole;
  invite_status: InviteStatus;
};

export type MeetingDetail = {
  id: number;
  title: string;
  description: string | null;
  status: MeetingStatus;
  organizer: UserBrief;
  allow_suggestions: boolean;
  participants: Participant[];
  place_options: PlaceOption[];
  time_options: TimeOption[];
  selected_place_id: number | null;
  selected_time_id: number | null;
  created_at: string;
  votes_count: number;
  votes_total: number;
};

export type CreateMeetingPayload = {
  title: string;
  description?: string | null;
  allow_suggestions: boolean;
  participant_ids: number[];
  place_options: {
    name: string;
    category?: string | null;
    address?: string | null;
    latitude?: number | null;
    longitude?: number | null;
  }[];
  time_options: { start_at: string }[];
};

export const meetingsApi = {
  list: (scope: MeetingsScope) =>
    api.get<MeetingShort[]>(`/meetings?scope=${scope}`),

  get: (id: number | string) => api.get<MeetingDetail>(`/meetings/${id}`),

  create: (payload: CreateMeetingPayload) =>
    api.post<unknown>("/meetings", payload),

  votePlace: (optionId: number | string) =>
    api.post<MeetingDetail>(`/meetings/place-options/${optionId}/vote`),

  unvotePlace: (optionId: number | string) =>
    api.delete<MeetingDetail>(`/meetings/place-options/${optionId}/vote`),

  addPlaceOption: (
    meetingId: number | string,
    name: string,
    place?: { address?: string | null; latitude?: number | null; longitude?: number | null },
  ) =>
    api.post<MeetingDetail>(`/meetings/${meetingId}/place-options`, {
      name,
      ...(place ? place : {}),
    }),

  closePlace: (meetingId: number | string) =>
    api.post<MeetingDetail>(`/meetings/${meetingId}/close-place`),

  voteTime: (optionId: number | string) =>
    api.post<MeetingDetail>(`/meetings/time-options/${optionId}/vote`),

  unvoteTime: (optionId: number | string) =>
    api.delete<MeetingDetail>(`/meetings/time-options/${optionId}/vote`),

  addTimeOption: (meetingId: number | string, startAt: string) =>
    api.post<MeetingDetail>(`/meetings/${meetingId}/time-options`, { start_at: startAt }),

  closeTime: (meetingId: number | string) =>
    api.post<MeetingDetail>(`/meetings/${meetingId}/close-time`),

  finalize: (meetingId: number | string) =>
    api.post<MeetingDetail>(`/meetings/${meetingId}/finalize`),

  invite: (
    meetingId: number | string,
    payload: { user_id?: number; contact?: string },
  ) => api.post<MeetingDetail>(`/meetings/${meetingId}/invite`, payload),

  cancelInvite: (meetingId: number | string, userId: number | string) =>
    api.delete<MeetingDetail>(`/meetings/${meetingId}/invite/${userId}`),

  listInvitations: () => api.get<MeetingShort[]>(`/meetings/invitations`),

  respond: (meetingId: number | string, response: "accepted" | "declined") =>
    api.post<MeetingDetail>(`/meetings/${meetingId}/respond`, { response }),
};
