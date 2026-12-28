package book

import "errors"

var (
	ErrNotFound  = errors.New("not found")
	ErrWordInUse = errors.New("a word missing from the file already has study progress")
)

type Clip struct {
	Start float64 `json:"start"`
	End   float64 `json:"end"`
}

type Part struct {
	Form        string `json:"form"`
	Meaning     string `json:"meaning"`
	Translation string `json:"translation,omitempty"`
	Kind        string `json:"kind"`
}

type Sense struct {
	PartOfSpeech string `json:"partOfSpeech"`
	Meaning      string `json:"meaning"`
}

type Related struct {
	Relation     string `json:"relation"`
	Term         string `json:"term"`
	PartOfSpeech string `json:"partOfSpeech"`
	Meaning      string `json:"meaning"`
}

type Example struct {
	Text        string   `json:"text"`
	Translation string   `json:"translation"`
	Focus       []string `json:"focus"`
	Senses      Senses   `json:"senses,omitempty"`
	Underlines  []Span   `json:"underlines,omitempty"`
	Audio       *Clip    `json:"audio"`
}

type Detail struct {
	Pronunciations []string  `json:"pronunciations"`
	Audio          *Clip     `json:"audio"`
	Parts          []Part    `json:"parts"`
	Senses         []Sense   `json:"senses"`
	Related        []Related `json:"related"`
	Examples       []Example `json:"examples"`
}

type Word struct {
	ID           int64           `json:"id"`
	SectionID    int64           `json:"sectionId"`
	Headword     string          `json:"headword"`
	Page         int             `json:"page"`
	Track        int             `json:"track"`
	Note         string          `json:"note"`
	Frequency    string          `json:"frequency"`
	Story        *StorySentence  `json:"story"`
	LaterStories []StorySentence `json:"-"`
	EpisodesRead []StorySentence `json:"-"`
	StoryIDs     []int64         `json:"storyIds,omitempty"`
	NewSentence  *NewSentence    `json:"newSentence"`
	Pattern      *Pattern        `json:"pattern"`
	Collocation  *Pattern        `json:"collocation"`
	WordForm     *WordForm       `json:"wordForm"`
	NearSynonym  *NearSynonym    `json:"nearSynonym"`
	MixUps       []MixUp         `json:"mixUps,omitempty"`
	Origin       string          `json:"origin,omitempty"`
	UsageNote    string          `json:"usageNote,omitempty"`
	OwnSentences []StorySentence `json:"ownSentences"`
	Detail
}

const AlphabeticalPart = 5

type Section struct {
	ID       int64    `json:"id"`
	Part     int      `json:"part"`
	Group    string   `json:"group"`
	Affix    string   `json:"affix"`
	Variants []string `json:"variants"`
	Meaning  string   `json:"meaning"`
	WordIDs  []int64  `json:"-"`
}

func (w *Word) removeClips() {
	w.Audio = nil
	for i := range w.Examples {
		w.Examples[i].Audio = nil
	}
}
