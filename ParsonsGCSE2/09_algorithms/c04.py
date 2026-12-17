def merge(left, right):
    merged = []
    leftIndex = 0
    rightIndex = 0
# start
    while leftIndex < len(left) and rightIndex < len(right):
        if left[leftIndex] <= right[rightIndex]:
            merged.append(left[leftIndex])
            leftIndex = leftIndex + 1
        else:
            merged.append(right[rightIndex])
            rightIndex = rightIndex + 1
    while leftIndex < len(left) or rightIndex < len(right): #distractor
# end
    # Copy what is left of left
# start
    while leftIndex < len(left):
        merged.append(left[leftIndex])
        leftIndex = leftIndex + 1
# end
    # Copy what is left of right
    while rightIndex < len(right):
        merged.append(right[rightIndex])
        rightIndex = rightIndex + 1
    return (merged)
print(merge([2, 5, 8], [1, 3, 9, 10]))
print(merge([1, 4, 6, 7], [2, 3]))
