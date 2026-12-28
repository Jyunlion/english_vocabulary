package concurrent

import (
	"context"

	"golang.org/x/sync/errgroup"
)

type Task func(context.Context) error

func Run(ctx context.Context, tasks ...Task) error {
	group, groupCtx := errgroup.WithContext(ctx)
	for _, task := range tasks {
		group.Go(func() error { return task(groupCtx) })
	}
	return group.Wait()
}

func Into[T any](target *T, load func(context.Context) (T, error)) Task {
	return func(ctx context.Context) error {
		loaded, err := load(ctx)
		if err == nil {
			*target = loaded
		}
		return err
	}
}

func IntoWith[T, A any](target *T, load func(context.Context, A) (T, error), argument A) Task {
	return Into(target, func(ctx context.Context) (T, error) { return load(ctx, argument) })
}
