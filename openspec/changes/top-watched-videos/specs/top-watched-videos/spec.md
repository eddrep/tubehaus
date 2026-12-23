# Spec Delta

## Purpose

Позволяет пользователям видеть свои самые frequently просматриваемые видео, сгруппированные по каналам и подтемам, с возможностью создать умную подборку для быстрого доступа.

## ADDED Requirements

### Requirement: Пользователь может получить топ frequently просматриваемых видео
The system SHALL provide an endpoint `/yt/top` that returns videos ranked by how many times they were watched from the user's history.

#### Scenario: Successful request for top videos
- **WHEN** user requests `/yt/top?n=50`
- **THEN** system returns JSON with up to 50 most-watched videos from history, each with id, title, author, view count in history, and last watched timestamp

#### Scenario: Request with grouping by channel
- **WHEN** user requests `/yt/top?n=50&group=channel`
- **THEN** system returns videos grouped by author, with each group showing channel name and top videos from that channel

### Requirement: Пользователь может создать умную подборку Top Watched
The system SHALL allow users to create a special playlist type that automatically updates with most-watched videos.

#### Scenario: Creating a top-watched playlist
- **WHEN** user creates playlist with `type=top-watched`
- **THEN** system creates a playlist that automatically updates to show top 50 most-watched videos

#### Scenario: Playlist auto-updates when history changes
- **WHEN** user watches a video and history is updated
- **THEN** any top-watched playlists are recalculated to reflect new viewing data

### Requirement: История может быть отсортирована по частоте просмотра
The system SHALL allow sorting history by watch frequency instead of only by date.

#### Scenario: Requesting history sorted by frequency
- **WHEN** user requests `/yt/hist?sort=frequency&n=100`
- **THEN** system returns history items sorted by how many times each video was watched, descending

#### Scenario: Frequency sort with date tiebreaker
- **WHEN** multiple videos have same watch count in history
- **THEN** videos are ordered by most recent watch timestamp first

### Requirement: Пользователь может фильтровать топ по времени
The system SHALL allow filtering top videos by time period.

#### Scenario: Top videos from last 30 days
- **WHEN** user requests `/yt/top?days=30&n=20`
- **THEN** system returns top 20 most-watched videos from the last 30 days only

#### Scenario: Top videos from all time
- **WHEN** user requests `/yt/top?n=20` without days parameter
- **THEN** system returns top 20 most-watched videos from entire history

### Requirement: Пользователь может получить топ по каналу
The system SHALL allow retrieving most-watched videos from a specific channel.

#### Scenario: Top videos from specific channel
- **WHEN** user requests `/yt/top?channel=UCxxxxxxxxxxx&n=10`
- **THEN** system returns top 10 most-watched videos from that specific channel

### Requirement: Топ учитывает только Regular videos, не Shorts
The system SHALL exclude Shorts videos from top-watched calculations.

#### Scenario: Shorts excluded from top list
- **WHEN** user requests top videos
- **THEN** system excludes all videos marked as Shorts from the results

#### Scenario: Live streams included in top list
- **WHEN** a live stream was watched multiple times
- **THEN** system includes it in top-watched results with appropriate metadata

### Requirement: Пользователь может получить статистику просмотров
The system SHALL provide watch statistics for top videos.

#### Scenario: Requesting watch statistics
- **WHEN** user requests `/yt/top/stats?n=10`
- **THEN** system returns aggregate statistics: total watch count, unique videos watched, average watches per video, top channel by watch count

### Requirement: Подборка Top Watched синхронизируется между устройствами
The system SHALL keep top-watched playlists synchronized across all user devices.

#### Scenario: Playlist created on one device
- **WHEN** user creates top-watched playlist on device A
- **THEN** playlist appears and auto-updates on all other devices with same account

#### Scenario: Playlist deleted on one device
- **WHEN** user deletes top-watched playlist on device A
- **THEN** playlist is removed from all other devices with same account