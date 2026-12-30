package study_test

import (
	"context"
	"slices"
	"testing"
	"time"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/book/booktest"
	"github.com/Jyunlion/english_vocabulary/backend/internal/study"
)

func (f *fixture) learned() study.Learned {
	f.t.Helper()
	learned, err := f.service.Learned(context.Background())
	if err != nil {
		f.t.Fatal(err)
	}
	return learned
}

func TestLearnedWordsAreListedByDayStartingFromTheLatest(t *testing.T) {
	f := newFixture(t, 30)
	if got := f.learned(); len(got.Days) != 0 || len(got.OftenForgotten) != 0 {
		t.Fatalf("got %+v", got)
	}
	items := f.queue()
	f.introduce(items[1].Word.ID)
	f.introduce(items[0].Word.ID)
	f.now = f.now.AddDate(0, 0, 3)
	f.introduce(items[2].Word.ID)
	got := f.learned()
	if got.Today != "2026-03-13" || len(got.Days) != 2 || got.Days[0].Date != "2026-03-13" || got.Days[1].Date != "2026-03-10" {
		t.Fatalf("got %+v", got)
	}
	if first := got.Days[1].Words; len(first) != 2 || first[0].Headword != "word000" || first[1].Headword != "word001" {
		t.Fatalf("got %+v", first)
	}
}

func TestOnlyWordsForgottenOnTwoLaterDaysAndNotYetFirmAreOftenForgotten(t *testing.T) {
	f := newFixture(t, 4)
	items := f.queue()
	for i := range items {
		f.introduce(items[i].Word.ID)
	}
	for day := range 4 {
		for i, days := range []int{2, 3, 4, 4} {
			if day < days {
				f.review(items[i].Word.ID, study.Forgot)
				f.review(items[i].Word.ID, study.Forgot)
			}
		}
		if day < 3 {
			f.now = f.now.AddDate(0, 0, 1)
		}
	}
	if _, err := f.pool.Exec(context.Background(), `UPDATE cards SET stability = 30 WHERE word_id = $1`, items[3].Word.ID); err != nil {
		t.Fatal(err)
	}
	got := f.learned().OftenForgotten
	if len(got) != 2 || got[0].Headword != "word002" || got[0].Times != 3 || got[1].Headword != "word001" {
		t.Fatalf("got %+v", got)
	}
	if count := f.summary().ForgottenCount; count != 2 {
		t.Fatalf("got %d often forgotten words", count)
	}
}

func TestLookalikesAreListedOnceBothWereReviewed(t *testing.T) {
	f := newFixture(t, 1)
	if err := book.NewStore(f.pool).Import(context.Background(), booktest.File("stapling", "sampling")); err != nil {
		t.Fatal(err)
	}
	ids := map[string]int64{}
	for _, item := range f.queue() {
		ids[item.Word.Headword] = item.Word.ID
		f.introduce(item.Word.ID)
	}
	f.review(ids["stapling"], study.Recalled)
	if got := f.learned().Lookalikes; len(got) != 0 {
		t.Fatalf("got %+v", got)
	}
	f.review(ids["sampling"], study.Recalled)
	got := f.learned().Lookalikes
	if len(got) != 2 || got[0].LooksLike != got[1].Headword || got[1].LooksLike != got[0].Headword {
		t.Fatalf("got %+v", got)
	}
}

func TestLearnedTellsWhatTheLastSevenDaysBrought(t *testing.T) {
	f := newFixture(t, 2)
	ids := []int64{f.queue()[0].Word.ID, f.queue()[1].Word.ID}
	for _, id := range ids {
		f.introduce(id)
		f.review(id, study.Forgot)
		f.review(id, study.Recalled)
	}
	got := f.learned()
	if len(got.ForgottenLately) != 2 || len(got.SectionsLately) != 1 || got.SectionsLately[0].Count != 2 {
		t.Fatalf("got %+v and %+v on the first day", got.ForgottenLately, got.SectionsLately)
	}
	if summary := f.summary(); summary.RecoveredToday != len(got.ForgottenLately) {
		t.Fatalf("the finish screen counts %d missed words, the list has %d", summary.RecoveredToday, len(got.ForgottenLately))
	}
	f.now = f.now.AddDate(0, 0, 7)
	f.review(ids[1], study.Forgot)
	f.review(ids[1], study.Forgot)
	got = f.learned()
	if len(got.ForgottenLately) != 1 || got.ForgottenLately[0].ID != ids[1] || got.ForgottenLately[0].Times != 1 || len(got.SectionsLately) != 0 {
		t.Fatalf("got %+v and %+v a week later", got.ForgottenLately, got.SectionsLately)
	}
}

func TestRecentGainsLeaveOutWordsNotRecalledYetOrKnownBefore(t *testing.T) {
	f := newFixture(t, 3)
	items := f.queue()
	f.markKnown(items[0].Word.ID)
	f.introduce(items[1].Word.ID)
	if got := f.learned().SectionsLately; len(got) != 0 {
		t.Fatalf("got %+v before any new word was recalled", got)
	}
	if got := f.summary().WeekLearned; got != 0 {
		t.Fatalf("got %d words learned before any new word was recalled", got)
	}
	f.review(items[1].Word.ID, study.Recalled)
	if got := f.learned().SectionsLately; len(got) != 1 || got[0].Count != 1 {
		t.Fatalf("got %+v after one was recalled", got)
	}
	if got := f.summary().WeekLearned; got != 1 {
		t.Fatalf("got %d words learned after one was recalled", got)
	}
}

func nearSynonyms(headwords ...string) book.ImportNearSynonyms {
	group := book.ImportNearSynonyms{}
	for _, headword := range headwords {
		use := book.NearSynonymUse{Difference: "差別", NearSynonymSentence: book.NearSynonymSentence{Text: "Say " + headword + ".", Translation: "說。", Focus: []string{headword}}}
		group.Words = append(group.Words, book.ImportNearSynonym{Headword: headword, NearSynonymUse: use})
	}
	return group
}

func (f *fixture) learnedNearSynonyms() []string {
	f.t.Helper()
	headwords := []string{}
	for _, word := range f.learned().NearSynonyms {
		headwords = append(headwords, word.Headword)
	}
	return headwords
}

func TestNearSynonymsAreListedOnceTwoOfAGroupWereReviewed(t *testing.T) {
	f := newFixture(t, 6)
	file := book.ImportFile{NearSynonyms: []book.ImportNearSynonyms{nearSynonyms("word000", "word001", "word002"), nearSynonyms("word003", "word004")}}
	if err := book.NewStore(f.pool).Import(context.Background(), file); err != nil {
		t.Fatal(err)
	}
	items := f.queue()
	for _, item := range items {
		f.introduce(item.Word.ID)
	}
	f.review(items[0].Word.ID, study.Recalled)
	f.review(items[3].Word.ID, study.Recalled)
	f.review(items[5].Word.ID, study.Recalled)
	if got := f.learnedNearSynonyms(); len(got) != 0 {
		t.Fatalf("got %v", got)
	}
	f.review(items[2].Word.ID, study.Recalled)
	if got := f.learnedNearSynonyms(); !slices.Equal(got, []string{"word000", "word002"}) {
		t.Fatalf("got %v", got)
	}
	f.now = f.now.AddDate(0, 0, 1)
	f.review(items[4].Word.ID, study.Recalled)
	if got := f.learnedNearSynonyms(); !slices.Equal(got, []string{"word004", "word003", "word000", "word002"}) {
		t.Fatalf("got %v", got)
	}
}

func TestReviewedWordsWithExercisesAreListedLatestFirst(t *testing.T) {
	f := newFixture(t, 4)
	form := func(headword string) book.ImportWordForm {
		forms := []book.Form{}
		for _, term := range []string{headword, "one", "two", "three"} {
			forms = append(forms, book.Form{Term: term, Sense: book.Sense{PartOfSpeech: "名", Meaning: "意思"}})
		}
		return book.ImportWordForm{Headword: headword, WordForm: book.WordForm{FormQuestion: book.FormQuestion{Text: "Say " + headword + ".", Translation: "說。", Focus: []string{headword}, Reason: "理由。"}, Forms: forms}}
	}
	pattern := book.ImportPattern{Headword: "word000", Pattern: book.Pattern{Phrase: "word000 at", Meaning: "意思", PatternSentence: book.PatternSentence{Text: "Say word000 at noon.", Translation: "說。", Focus: []string{"at"}}, Wrong: []string{"of", "by", "to"}, Tip: "時間用 at。"}}
	file := book.ImportFile{WordForms: []book.ImportWordForm{form("word000"), form("word001"), form("word003")}, Patterns: []book.ImportPattern{pattern}, Collocations: []book.ImportPattern{pattern}}
	if err := book.NewStore(f.pool).Import(context.Background(), file); err != nil {
		t.Fatal(err)
	}
	items := f.queue()
	for _, item := range items {
		f.introduce(item.Word.ID)
	}
	f.review(items[0].Word.ID, study.Recalled)
	f.review(items[2].Word.ID, study.Recalled)
	f.now = f.now.AddDate(0, 0, 1)
	f.review(items[1].Word.ID, study.Recalled)
	learned := f.learned()
	if got := learned.WordForms; len(got) != 2 || got[0].Headword != "word001" || got[1].Headword != "word000" {
		t.Errorf("got %+v", got)
	}
	if got := learned.Collocations; len(got) != 1 || got[0].Headword != "word000" || got[0].Collocation == nil || got[0].Collocation.Tip != "時間用 at。" {
		t.Errorf("collocations: got %+v", got)
	}
	if got := learned.Patterns; len(got) != 1 || got[0].Headword != "word000" {
		t.Errorf("got %+v", got)
	}
}

func TestFirmWordsWithACollocationAreAskedInEnglish(t *testing.T) {
	f := newFixture(t, 4)
	collocation := func(headword string) book.ImportPattern {
		return book.ImportPattern{Headword: headword, Pattern: book.Pattern{Phrase: headword + " it", Meaning: "意思", PatternSentence: book.PatternSentence{Text: "Say " + headword + " it.", Translation: "說。", Focus: []string{"it"}}, Wrong: []string{"of", "by", "to"}}}
	}
	if err := book.NewStore(f.pool).Import(context.Background(), book.ImportFile{Collocations: []book.ImportPattern{collocation("word000"), collocation("word001")}}); err != nil {
		t.Fatal(err)
	}
	for _, item := range f.queue() {
		f.introduce(item.Word.ID)
		f.review(item.Word.ID, study.Recalled)
	}
	if got := f.learned().FirmWords; got == nil || len(got) != 0 {
		t.Fatalf("got %+v before any word is firm", got)
	}
	if _, err := f.pool.Exec(context.Background(), `UPDATE cards SET stability = 400 WHERE word_id IN (SELECT id FROM words WHERE headword IN ('word000', 'word002'))`); err != nil {
		t.Fatal(err)
	}
	if got := f.learned().FirmWords; len(got) != 1 || got[0].Headword != "word000" {
		t.Errorf("got %+v", got)
	}
}

func TestALongBreakEasesOnlyTheFirstDayBackAndCountsAllForgottenWords(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t, 60)
	if err := f.service.AddExtraWords(ctx, 15); err != nil {
		t.Fatal(err)
	}
	for _, item := range f.queue() {
		f.introduce(item.Word.ID)
		f.review(item.Word.ID, study.Recalled)
	}
	f.now = f.now.AddDate(0, 0, 21)
	if got := f.summary().NewGoal; got != 3 {
		t.Fatalf("got %d new words on the day back", got)
	}
	var lastForgotten int64
	for _, item := range f.queue() {
		if item.Mode == "review" {
			f.review(item.Word.ID, study.Forgot)
			lastForgotten = item.Word.ID
			f.now = f.now.Add(time.Second)
		}
	}
	if got := f.summary().NewGoal; got != 3 {
		t.Fatalf("got %d new words later on the day back", got)
	}
	if got := f.learned(); len(got.ForgottenLately) != 25 || got.ForgottenLately[0].ID != lastForgotten {
		t.Fatalf("got %d forgotten words, not all of them with the last one first: %+v", len(got.ForgottenLately), got.ForgottenLately)
	}
	f.now = f.now.AddDate(0, 0, 1)
	if got := f.summary().NewGoal; got == 3 {
		t.Fatal("the day after the break is still eased")
	}
}

func TestATipOnSimilarSpellingsWaitsUntilTheOtherWordWasReviewed(t *testing.T) {
	f := newFixture(t, 3)
	file := book.ImportFile{MixUps: []book.ImportMixUp{{Headwords: []string{"word000", "word001"}, Tip: "看最後一個數字"}}}
	if err := book.NewStore(f.pool).Import(context.Background(), file); err != nil {
		t.Fatal(err)
	}
	items := f.queue()
	if len(items[0].Word.MixUps)+len(items[1].Word.MixUps) != 0 {
		t.Fatal("a tip names a word not met yet")
	}
	f.introduce(items[1].Word.ID)
	f.review(items[1].Word.ID, study.Recalled)
	got := f.queue()[0].Word
	if got.Headword != "word000" || len(got.MixUps) != 1 || got.MixUps[0].Others[0].Headword != "word001" {
		t.Fatalf("got %+v", got.MixUps)
	}
	if own := f.learned().Days[0].Words[0]; own.Headword != "word001" || len(own.MixUps) != 0 {
		t.Fatalf("got %+v", own.MixUps)
	}
}
