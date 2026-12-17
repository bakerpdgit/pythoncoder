# Stock update
REORDER_LEVEL = 10
# Read the stock
stock = []
file = open("stock.csv", "r")
# start
for line in file:
    fields = line.strip().split(",")
    stock.append([fields[0], int(fields[1])])
file.close()
# end
# Take away today's sales
# start
for item in stock:
    sold = int(input("How many " + item[0] + " sold? "))
    item[1] = item[1] - sold
    item[1] = sold #distractor
# end
# Save the new stock
file = open("newstock.csv", "w")
# start
for item in stock:
    file.write(item[0] + "," + str(item[1]) + "\n")
file.close()
    file.write(item[0] + "," + item[1] + "\n") #distractor
# end
# List the items to reorder
print("Reorder:")
# start
for item in stock:
    if item[1] < REORDER_LEVEL:
        print(item[0])
    if item[1] <= REORDER_LEVEL: #distractor
# end
