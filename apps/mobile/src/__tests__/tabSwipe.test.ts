import { tabSwipeProps } from '../lib/tabSwipe';

const ORDER = ['bio', 'services', 'portfolio', 'reviews'] as const;

describe('tabSwipeProps', () => {
  it('has no previous tab on the first one and no next on the last', () => {
    expect(tabSwipeProps(ORDER, 'bio', jest.fn())).toMatchObject({ hasPrev: false, hasNext: true });
    expect(tabSwipeProps(ORDER, 'portfolio', jest.fn())).toMatchObject({ hasPrev: true, hasNext: true });
    expect(tabSwipeProps(ORDER, 'reviews', jest.fn())).toMatchObject({ hasPrev: true, hasNext: false });
  });

  it('steps to the neighbour on either side', () => {
    const select = jest.fn();
    tabSwipeProps(ORDER, 'services', select).onStep(1);
    expect(select).toHaveBeenLastCalledWith('portfolio');
    tabSwipeProps(ORDER, 'services', select).onStep(-1);
    expect(select).toHaveBeenLastCalledWith('bio');
  });

  it('does nothing past the ends', () => {
    const select = jest.fn();
    tabSwipeProps(ORDER, 'bio', select).onStep(-1);
    tabSwipeProps(ORDER, 'reviews', select).onStep(1);
    expect(select).not.toHaveBeenCalled();
  });

  it('keys the swipe by the open tab', () => {
    expect(tabSwipeProps(ORDER, 'services', jest.fn()).stepKey).toBe('services');
  });
});
