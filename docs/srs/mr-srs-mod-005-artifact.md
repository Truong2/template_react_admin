# MR-SRS — EkoFrame Platform

## MOD_005 — Artifact (Requirement Document Input)

Upload and list the requirement documents a project's team feeds into the AI pipeline as source material. Function codes `AR1`/`AR2` are retained from the source spec; the display label is **"Requirement Document"** — the term **"Artifact"** is reserved for a step's confirmed _output_ (owned by the out-of-scope Agent/Workflow module, no dedicated table/API yet).

**Related WBS IDs:** FEAT-EKO-008

### FEAT_ART_001 — Artifact List & Upload

List requirement documents already uploaded to a project with their ingest status, and upload up to 10 files per request for asynchronous per-file ingestion into the project's isolated vector-store namespace.

- **Priority:** must_have
- **Actors:** Admin, PM, Member
- **Related WBS IDs:** FEAT-EKO-008

**User Stories**

- `US_FEAT_ART_001_01` — As a project member, I want to see every document uploaded to my project and its ingest status, so that I know what source material the pipeline can use.
- `US_FEAT_ART_001_02` — As a project member, I want to upload one or more requirement documents at once, so that I can quickly feed the pipeline without waiting on each file individually.

**Acceptance Criteria**

- `AC_FEAT_ART_001_01` — Given the caller is a member of the project, When the artifact list is requested, Then only artifacts belonging to that project are returned, each with `ingest_status`, section/chunk counts, uploader and timestamp
- `AC_FEAT_ART_001_02` — Given a batch of 1–10 files each in an allowed format and ≤ 50MB, When uploaded, Then each valid file is accepted individually (`Processing`), each invalid file is marked `rejected` with its own error code/message, and valid files in the same batch are unaffected by the rejected ones
- `AC_FEAT_ART_001_03` — Given every file in a batch is invalid, When uploaded, Then the whole request is rejected with `400`
- `AC_FEAT_ART_001_04` — Given at least one file is valid, When uploaded, Then the response is `202 Accepted` with a mixed array of `Processing` and `rejected` entries
- `AC_FEAT_ART_001_05` — Given an accepted file finishes ingestion, When processing completes, Then its `ingest_status` becomes `Ingested` with `detect_lang`, `sections`, and `chunks_embedded` populated
- `AC_FEAT_ART_001_06` — Given a file fails during ingestion (e.g. unreadable content), When that failure occurs, Then only that file's `ingest_status` becomes `Failed` with an error message; other files in the batch are unaffected and the original file remains available on storage

**Business Rules**

- `BR_FEAT_ART_001_01` — A caller only sees artifacts belonging to a project they are a member of (or any project, if Admin)
- `BR_FEAT_ART_001_02` — The raw storage URL is never returned directly; downloads use a short-lived (15-minute) presigned URL generated on demand
- `BR_FEAT_ART_001_03` — Maximum 10 files per upload request; allowed formats are `.docx`, `.pdf`, `.xlsx`, `.txt`, `.md`; maximum 50MB per file
- `BR_FEAT_ART_001_04` — Each file in a batch is validated and processed independently — one invalid or failed file never blocks or fails the others in the same request
- `BR_FEAT_ART_001_05` — Upload/ingest never invokes the generative LLM pipeline — this step only embeds content into the vector store; no generation token cost is incurred here
- `BR_FEAT_ART_001_06` — The vector-store namespace is strictly scoped to `project_id`; ingestion never reads or writes across project boundaries
- `BR_FEAT_ART_001_07` — Multiple uploads (same request or repeated over time) into the same project accumulate into the same namespace
- `BR_FEAT_ART_001_08` — Duplicate file names, including within the same batch, are permitted — artifacts are distinguished by `id`, not by name
- `BR_FEAT_ART_001_09` — Deleting an ingested artifact (out of scope for this document set's API surface, reserved for a future admin action) must also remove its corresponding chunks from the vector store, so the pipeline never returns stale content
- `BR_FEAT_ART_001_10` — Upload is rejected on an `Archived` project (write action), consistent with `MOD_004`'s archive-is-read-only rule; the list endpoint remains available on an `Archived` project

**API Contracts**

| Name                        | Method | Endpoint                               | Request                         | Success → data                                        | Error code → message                                                                                                         |
| --------------------------- | ------ | -------------------------------------- | ------------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| List artifacts by project   | GET    | `/api/projects/{project_id}/artifacts` | query PaginationFilterDto       | `OPERATION_SUCCESS` → `ArtifactListResponse`          | `FORBIDDEN` → `PERMISSION_DENIED`                                                                                            |
| Upload artifacts to project | POST   | `/api/projects/{project_id}/artifacts` | multipart UploadArtifactRequest | `ARTIFACT_UPLOAD_ACCEPTED` → `UploadArtifactResponse` | `NO_VALID_FILE` → `VALIDATION_ERROR_MSG`; `TOO_MANY_FILES` → `VALIDATION_ERROR_MSG`; `PROJECT_ARCHIVED` → `PROJECT_ARCHIVED` |

**UI Spec**

- **Screen `SCR_ART_001` — Artifacts Tab** (web): Artifact list (reuse DataTable) with per-row ingest status, and a drag-and-drop multi-file upload zone
  - Components: data_table/`artifacts_table`, file_dropzone/`artifact_upload_zone`, status_badge/`ingest_status_badge`
  - User flow:
    1. User opens the Artifacts tab (or the ingest step of the pipeline) → Load the project's artifact list
    2. User drags 1–10 files into the upload zone → Client-side pre-check of type/size, submit batch
    3. Server accepts valid files and rejects invalid ones in the same response → Show per-file status inline
    4. Each accepted file finishes ingesting asynchronously → Update its row to `Ingested` (or `Failed`) via a live update channel
  - Field validations: `files`→`ARTIFACT_FILE`, batch→`ARTIFACT_BATCH_SIZE`

**Edge Cases**

- A file is still `Processing` → the pipeline's next stage (out of scope) requires at least one `Ingested` artifact before it may run
- Unsupported file type in the batch (e.g. an image) → that entry is `rejected` with `UNSUPPORTED_FILE_TYPE`; the rest of the batch proceeds
- File exceeds 50MB → that entry is `rejected` with `FILE_TOO_LARGE`; the rest of the batch proceeds
- Batch exceeds 10 files → the entire request is rejected with `TOO_MANY_FILES` (no partial acceptance)
- Every file in the batch is invalid → `NO_VALID_FILE`, entire request rejected
- Upload attempted on an `Archived` project → `PROJECT_ARCHIVED`

**Dependencies**

- `MOD_004` — Artifact access and upload are gated by the caller's active membership and the target project's `Active`/`Archived` status
- `MOD_006` — Membership/role for the `FORBIDDEN` check on list and upload is resolved via the Permission module (or its cache), not re-derived locally
