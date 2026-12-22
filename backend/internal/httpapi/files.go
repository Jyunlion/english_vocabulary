package httpapi

import (
	"errors"
	"fmt"
	"io/fs"
	"net/http"
	"os"
	"path"
	"strconv"
	"strings"
)

func audioHandler(dir string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		track, err := strconv.Atoi(r.PathValue("track"))
		if err != nil || track < 0 || track > 999 {
			writeProblem(w, http.StatusNotFound, "找不到這段音檔。")
			return
		}
		root, err := os.OpenRoot(dir)
		if err != nil {
			writeInternalError(w, r, err)
			return
		}
		defer func() { _ = root.Close() }()
		file, err := root.Open(fmt.Sprintf("%03d.mp3", track))
		if errors.Is(err, fs.ErrNotExist) {
			writeProblem(w, http.StatusNotFound, "找不到這段音檔。")
			return
		}
		if err != nil {
			writeInternalError(w, r, err)
			return
		}
		defer func() { _ = file.Close() }()
		info, err := file.Stat()
		if err != nil {
			writeInternalError(w, r, err)
			return
		}
		w.Header().Set("Content-Type", "audio/mpeg")
		w.Header().Set("Cache-Control", "private, max-age=604800")
		http.ServeContent(w, r, info.Name(), info.ModTime(), file)
	}
}

func staticHandler(dir string) http.Handler {
	files := os.DirFS(dir)
	server := http.FileServerFS(files)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		name := strings.TrimPrefix(path.Clean(r.URL.Path), "/")
		if strings.HasPrefix(name, "assets/") {
			w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
			server.ServeHTTP(w, r)
			return
		}
		w.Header().Set("Cache-Control", "no-cache")
		if info, err := fs.Stat(files, name); name == "" || err != nil || info.IsDir() {
			http.ServeFileFS(w, r, files, "index.html")
			return
		}
		server.ServeHTTP(w, r)
	})
}
