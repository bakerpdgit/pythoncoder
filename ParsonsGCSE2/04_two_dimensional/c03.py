sales = [[12, 15, 9, 20], [8, 11, 14, 6], [17, 13, 10, 12]]
# start
for column in range(4):
    total = 0
    for row in range(3):
        total = total + sales[row][column]
    print("Day " + str(column + 1) + ": " + str(total))
    for row in range(4): #distractor
# end
