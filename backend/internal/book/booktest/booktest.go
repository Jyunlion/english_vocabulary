package booktest

import (
	"encoding/json"
	"fmt"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
)

func File(headwords ...string) book.ImportFile {
	section := book.ImportSection{Part: 1, Group: "測試字首", Affix: "test-", Variants: []string{}, Meaning: "for tests"}
	for i, headword := range headwords {
		section.Words = append(section.Words, book.ImportWord{
			Headword: headword,
			Page:     i + 1,
			Track:    1,
			Detail: book.Detail{
				Pronunciations: []string{"tɛst"},
				Audio:          &book.Clip{Start: 0, End: 1},
				Parts:          []book.Part{{Form: headword, Meaning: "test", Kind: "root"}},
				Senses:         []book.Sense{{PartOfSpeech: "名", Meaning: "測試"}},
				Related:        []book.Related{},
				Examples:       []book.Example{{Text: "A " + headword + " box.", Translation: "一個盒子。", Focus: []string{headword}}},
			},
		})
	}
	return book.ImportFile{Sections: []book.ImportSection{section}}
}

func Encode(t *testing.T, file book.ImportFile) string {
	t.Helper()
	encoded, err := json.Marshal(file)
	if err != nil {
		t.Fatal(err)
	}
	return string(encoded)
}

func JSON(headword, kind string) string {
	return fmt.Sprintf(`{"sections":[{"part":1,"group":"測試字首","affix":"un-","variants":[],"meaning":"not","words":[{
		"headword":%q,"page":1,"track":1,"pronunciations":["test"],"audio":null,
		"parts":[{"form":"lock","meaning":"lock","kind":%q}],
		"senses":[{"partOfSpeech":"形","meaning":"可解鎖的"}],"related":[{"relation":"derivative","term":"locksmith","partOfSpeech":"名","meaning":"鎖匠"}],
		"examples":[{"text":"An unlockable door.","translation":"可解鎖的門。","focus":["unlockable"],"audio":null}]}]}]}`, headword, kind)
}
