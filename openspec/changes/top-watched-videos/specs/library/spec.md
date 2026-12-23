# Spec Delta

## MODIFIED Requirements

### Requirement: Library keeps watch history
The library SHALL keep watch history with data about each video watched, including timestamp, title, author, and video metadata.

#### Scenario: Video added to history
- **WHEN** user watches a video
- **THEN** system adds entry to history with video id, title, author, authorId, length, published date, views, and watch timestamp

#### Scenario: History keeps up to 20000 entries
- **WHEN** user watches more than 20000 videos
- **THEN** system keeps only the 20000 most recent entries, removing oldest

### Requirement: Library supports watch count tracking
The library SHALL track how many times each video was watched.

#### Scenario: Video watched multiple times
- **WHEN** user watches the same video multiple times
- **THEN** system maintains watch count for that video in history

#### Scenario: Watch count from position data
- **WHEN** video position data exists in library
- **THEN** system can derive watch count from resume points

### Requirement: Library supports frequency queries
The library SHALL support queries that sort or filter history by watch frequency.

#### Scenario: Query history by frequency
- **WHEN** client requests history sorted by watch frequency
- **THEN** library returns items ordered by watch count descending, then by timestamp descending

#### Scenario: Query history by time range
- **WHEN** client requests history from specific time period
- **THEN** library filters items by watch timestamp within that range