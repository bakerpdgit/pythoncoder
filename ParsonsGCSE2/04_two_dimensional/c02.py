shops = ["North", "South", "East"]
sales = [[12, 15, 9, 20], [8, 11, 14, 6], [17, 13, 10, 12]]
# start
for row in range(len(sales)):
    total = 0
    for column in range(len(sales[row])):
        total = total + sales[row][column]
    print(shops[row] + ": " + str(total))
    total = total + sales[column][row] #distractor
# end
