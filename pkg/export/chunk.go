package export

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"

	"github.com/Fx64b/obsidianator/pkg/vault"
)

// NoteChunk is the per-note payload fetched on demand in chunked mode: just
// the heavy fields the index omits.
type NoteChunk struct {
	ID        string `json:"id"`
	Content   string `json:"content"`
	PlainText string `json:"plainText"`
}

// SearchEntry is one record in the lazily-loaded full-text search index.
type SearchEntry struct {
	ID        string `json:"id"`
	Title     string `json:"title"`
	PlainText string `json:"plainText"`
}

// ChunkedData holds the in-memory JSON artifacts of a chunked vault export.
type ChunkedData struct {
	Index  []byte
	Search []byte
	Chunks map[string][]byte // note ID -> marshaled NoteChunk JSON
}

// BuildChunkedData splits a VaultData into its chunked JSON payloads in memory:
//   - Index (vault-data.json): metadata-only index with chunked:true
//   - Chunks (notes/<id>.json): content + plainText per note
//   - Search (search-index.json): id/title/plainText for every note
func BuildChunkedData(data *vault.VaultData) (*ChunkedData, error) {
	chunks := make(map[string][]byte, len(data.Notes))
	search := make([]SearchEntry, 0, len(data.Notes))
	for i := range data.Notes {
		n := &data.Notes[i]
		chunk := NoteChunk{ID: n.ID, Content: n.Content, PlainText: n.PlainText}
		b, err := json.Marshal(chunk)
		if err != nil {
			return nil, fmt.Errorf("marshaling chunk %s: %w", n.ID, err)
		}
		chunks[n.ID] = b
		search = append(search, SearchEntry{ID: n.ID, Title: n.Title, PlainText: n.PlainText})
	}

	searchBytes, err := json.Marshal(search)
	if err != nil {
		return nil, fmt.Errorf("marshaling search index: %w", err)
	}

	// Build the metadata-only index. Copy notes by value and blank the heavy
	// fields; the original data (used by SEO pre-rendering) keeps its content.
	index := *data
	index.Chunked = true
	index.Notes = make([]vault.Note, len(data.Notes))
	copy(index.Notes, data.Notes)
	for i := range index.Notes {
		index.Notes[i].Content = ""
		index.Notes[i].PlainText = ""
	}

	indexBytes, err := json.MarshalIndent(&index, "", "  ")
	if err != nil {
		return nil, fmt.Errorf("marshaling index: %w", err)
	}

	return &ChunkedData{
		Index:  indexBytes,
		Search: searchBytes,
		Chunks: chunks,
	}, nil
}

// writeChunkedData writes the chunked representation of a vault:
//   - vault-data.json: a metadata-only index (every note keeps its structure —
//     title, links, tags, headers, dates — but Content/PlainText are blanked),
//     flagged chunked:true so the frontend knows to fetch content lazily
//   - notes/<id>.json: the content + plainText for one note, fetched when that
//     note (or a transclusion/preview of it) is shown
//   - search-index.json: id/title/plainText for every note, loaded on first
//     search so the index itself stays small
//
// This lets large vaults become interactive (sidebar, graph, title search,
// canvases) as soon as the small index loads, without downloading every note's
// body up front.
func writeChunkedData(data *vault.VaultData, outputDir string) error {
	cd, err := BuildChunkedData(data)
	if err != nil {
		return err
	}

	notesDir := filepath.Join(outputDir, "notes")
	if err := os.MkdirAll(notesDir, 0755); err != nil {
		return fmt.Errorf("creating notes dir: %w", err)
	}
	for id, b := range cd.Chunks {
		if err := os.WriteFile(filepath.Join(notesDir, id+".json"), b, 0644); err != nil {
			return fmt.Errorf("writing chunk %s: %w", id, err)
		}
	}
	if err := os.WriteFile(filepath.Join(outputDir, "search-index.json"), cd.Search, 0644); err != nil {
		return fmt.Errorf("writing search index: %w", err)
	}
	if err := os.WriteFile(filepath.Join(outputDir, "vault-data.json"), cd.Index, 0644); err != nil {
		return fmt.Errorf("writing index: %w", err)
	}
	return nil
}
