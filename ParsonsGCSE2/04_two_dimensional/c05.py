stock = [["pens", 40], ["rulers", 12], ["glue", 0]]
stock.append(["scissors", 15])
stock[1][1] = stock[1][1] - 2
# start
for item in stock:
    if item[1] == 0:
        print(item[0] + ": out of stock")
    else:
        print(item[0] + ": " + str(item[1]))
    if item[0] == 0: #distractor
# end
