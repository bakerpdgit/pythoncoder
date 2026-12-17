item = input("Item: ")
price = float(input("Price: "))
# start
line = "-" * 18
print(line)
print("{:<10}{:>8.2f}".format(item, price))
print(line)
print("{:>10}{:<8.2f}".format(item, price)) #distractor
# end
