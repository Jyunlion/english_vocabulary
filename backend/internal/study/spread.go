package study

import "github.com/Jyunlion/english_vocabulary/backend/internal/book"

const sectionGap = 5

func spreadSections(ids []int64, sections []book.Section) []int64 {
	sectionOf := map[int64]book.Section{}
	for _, section := range sections {
		for _, id := range section.WordIDs {
			sectionOf[id] = section
		}
	}
	waiting := append([]int64{}, ids...)
	spread := make([]int64, 0, len(ids))
	for len(waiting) > 0 {
		best, lowest := 0, 0
		for i, id := range waiting {
			likeness := likenessToRecent(sectionOf[id], spread, sectionOf)
			if i == 0 || likeness < lowest {
				best, lowest = i, likeness
			}
			if lowest == 0 {
				break
			}
		}
		spread = append(spread, waiting[best])
		waiting = append(waiting[:best], waiting[best+1:]...)
	}
	return spread
}

func likenessToRecent(section book.Section, done []int64, sectionOf map[int64]book.Section) int {
	likeness := 0
	for distance := 1; distance <= min(sectionGap, len(done)); distance++ {
		earlier := sectionOf[done[len(done)-distance]]
		if earlier.ID == section.ID {
			return 2 * (sectionGap - distance + 1)
		}
		if distance == 1 && earlier.Part == section.Part && earlier.Group == section.Group {
			likeness = 1
		}
	}
	return likeness
}
